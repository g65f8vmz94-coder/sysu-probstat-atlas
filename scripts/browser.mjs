import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright';

const base = fileURLToPath(new URL('../', import.meta.url));
const proofs = path.join(base, 'verification');
const dist = path.join(base, 'dist');
const report = { passed: false, timestamp: new Date().toISOString(), states: [], actions: [], screenshots: [], disclosures: [], consoleErrors: [], pageErrors: [], requestFailures: [], externalRequests: [], overflows: [] };
await mkdir(proofs, { recursive: true });
assert.ok(existsSync(path.join(dist, 'index.html')), '请先运行 npm run build');
let server;
let browser;

async function localOrigin() {
  if (process.env.PROBSTAT_URL) return new URL(process.env.PROBSTAT_URL).origin;
  server = spawn('python3', ['-u', 'scripts/serve.py', '--port', '0'], {
    cwd: base, stdio: ['ignore', 'pipe', 'pipe']
  });
  server.stderr.resume();
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error('本地服务启动超时')), 15000);
    const lines = createInterface({ input: server.stdout });
    const finish = fn => value => { clearTimeout(timeout); lines.close(); fn(value); };
    server.once('error', finish(reject));
    server.once('exit', code => finish(reject)(Error('本地服务退出 ' + code)));
    lines.on('line', line => {
      const url = line.match(/http:\/\/127\.0\.0\.1:\d+/);
      if (url) finish(resolve)(url[0]);
    });
  });
}
const stateName = page => new URL(page.url()).pathname.split('/').at(-1);
async function inspect(page, label) {
  await page.evaluate(() => document.fonts.ready);
  const layout = await page.evaluate(() => {
    const bad = document.documentElement.scrollWidth - window.innerWidth;
    return {
      overflow: Math.max(0, bad), formulaErrors: document.querySelectorAll('.katex-error').length,
      offenders: bad > 0 ? [...document.querySelectorAll('body *')].filter(el => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.right > innerWidth + 1 && !el.closest('svg, .katex');
      }).slice(0, 8).map(el => el.tagName + '.' + el.className) : []
    };
  });
  const view = page.viewportSize().width;
  report.states.push({ page: stateName(page), width: view, state: label });
  if (layout.overflow) report.overflows.push({ page: stateName(page), width: view, ...layout });
  assert.equal(layout.overflow, 0, `${view}px ${stateName(page)} ${label} ${layout.offenders.join(', ')}`);
  assert.equal(layout.formulaErrors, 0, 'KaTeX 渲染错误');
}
async function snap(page, name) {
  const file = `${page.viewportSize().width}-${name}.png`;
  await page.screenshot({ path: path.join(proofs, file), animations: 'disabled' });
  report.screenshots.push(file);
}
function action(description) { report.actions.push(description); }
async function visit(page, origin, url) {
  const res = await page.goto(new URL(url, origin).href, { waitUntil: 'load' });
  assert.ok(res?.ok(), `页面响应异常 ${url} ${res?.status()}`);
  assert.ok(await page.locator('main h1').count(), `页面缺少标题 ${url}`);
}
async function drag(page, slider, graph) {
  await slider.scrollIntoViewIfNeeded();
  const original = await slider.inputValue();
  const before = await graph.evaluate(el => el.outerHTML);
  const bounds = await slider.boundingBox();
  const fraction = await slider.evaluate(el => (+el.value - +el.min) / (+el.max - +el.min));
  const sx = bounds.x + 8 + (bounds.width - 16) * fraction;
  const end = bounds.x + bounds.width * (fraction < .6 ? .83 : .22);
  const y = bounds.y + bounds.height / 2;
  await page.mouse.move(sx, y);
  await page.mouse.down();
  await page.mouse.move(end, y, { steps: 5 });
  await page.mouse.up();
  assert.notEqual(await slider.inputValue(), original, '实体拖动必须改变滑杆值');
  assert.notEqual(await graph.evaluate(el => el.outerHTML), before, '实体拖动必须更新图形');
}
async function selectCase(page, group, target, variance, side) {
  await page.locator('#pop').selectOption({ label: group });
  await page.locator('#target').selectOption({ label: target });
  await page.locator('#variance').selectOption({ label: variance });
  await page.locator('#tail').selectOption({ label: side });
  const result = page.locator('.result-sheet:visible');
  assert.equal(await result.count(), 1);
  assert.equal(await result.getAttribute('data-side'), side);
  assert.ok(await result.locator('.katex-display').count() >= 3);
  return result;
}

async function checkOfflineDisclosures(browser, width) {
  const context = await browser.newContext({
    viewport: { width, height: width === 1440 ? 960 : 844 }, reducedMotion: 'reduce',
    deviceScaleFactor: 1, hasTouch: width < 500, offline: true, serviceWorkers: 'block'
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(7000);
    page.on('pageerror', e => report.pageErrors.push({ page: stateName(page), message: e.message }));
    page.on('console', m => { if (m.type() === 'error') report.consoleErrors.push({ page: stateName(page), message: m.text() }); });
    page.on('request', r => { if (/^https?:/.test(r.url())) report.externalRequests.push(r.url()); });
    page.on('requestfailed', r => report.requestFailures.push({ page: stateName(page), error: r.failure()?.errorText }));
    const file = name => pathToFileURL(path.join(dist, name)).href;
    await page.goto(file('rescue.html'));
    const group = page.locator('.fold-group').filter({has:page.locator('#decision')});
    assert.equal(await group.count(), 1, '速查的三个时段应属于一个分组');
    const ids = await group.locator('details.fold-row').evaluateAll(rows => rows.map(row => row.id));
    assert.deepEqual(ids, ['distributions','pivots','decision']);
    for (const row of await group.locator('details[open]').all()) await row.locator('summary').click();
    await inspect(page,'离线速查 · 三段收起');
    if (width !== 320) {
      await group.evaluate(el => el.scrollIntoView({block:'center'}));
      await snap(page,'rescue-folds');
    }
    for (const [id, selector, count] of [
      ['distributions','tbody tr',12], ['pivots','.formula-grid > div',6]
    ]) {
      const section = page.locator('#'+id);
      const toggle = section.locator(':scope > summary');
      await toggle.click();
      assert.equal(await section.locator(selector).count(), count);
      assert.ok(await section.locator(selector).last().isVisible());
      await inspect(page,'离线速查 · '+id);
      await toggle.click();
    }

    const decision = page.locator('#decision');
    const trigger = decision.locator(':scope > summary');
    assert.ok((await trigger.boundingBox()).height >= 44, '分段标题触控区域至少 44px');
    if (width < 500) await trigger.tap(); else await trigger.click();
    assert.equal(await trigger.evaluate(el => el.matches(':focus-visible')), false);
    assert.equal(await decision.evaluate(el => el.open), true);
    assert.ok(await decision.locator('#pop').isVisible());
    await trigger.press('Space');
    assert.equal(await decision.evaluate(el => el.open), false, '减少动态模式须即时关闭');
    await page.keyboard.press('Tab');
    assert.equal(await decision.evaluate(el => el.contains(document.activeElement)), false, '关闭后跳过正文控件');
    await page.keyboard.press('Shift+Tab');
    assert.ok(await trigger.evaluate(el => document.activeElement === el && el.matches(':focus-visible')));
    await trigger.press('Enter');
    assert.equal(await decision.evaluate(el => el.open), true);
    await page.keyboard.press('Tab');
    assert.ok(await decision.locator('.fold-panel').evaluate(el => el.contains(document.activeElement)));
    await trigger.press('Space');

    await page.emulateMedia({reducedMotion:'no-preference'});
    const movement = await decision.evaluate(async row => {
      const trigger = row.querySelector('summary');
      const panel = row.querySelector('.fold-panel');
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
      trigger.click();
      const full = panel.scrollHeight;
      let middle = 0;
      for (let i = 0; i < 90; i++) {
        await frame();
        const h = panel.getBoundingClientRect().height;
        if (h > full * .20 && h < full - 2) { middle = h; break; }
        if (h >= full - 2) break;
      }
      if (!middle) return {intermediate:false};
      trigger.click();
      const continuous = Math.abs(panel.getBoundingClientRect().height-middle) < 2;
      let descending = false;
      for (let i = 0; i < 90 && row.open; i++) {
        await frame();
        const h = panel.getBoundingClientRect().height;
        if (h > 1 && h < middle - 1) descending = true;
      }
      return {intermediate:true, continuous, descending, closed:!row.open};
    });
    assert.deepEqual(movement, {intermediate:true, continuous:true, descending:true, closed:true}, '速查正文展开及途中反向应连续');

    await page.goto(file('rescue.html')+'#decision');
    assert.equal(await decision.evaluate(el => el.open), true);
    await selectCase(page,'双总体','均值差','未知但相等','右侧');
    await inspect(page,'离线直达决策树并选条件');
    await page.goto(file('chapter-1.html'));
    const sectionId = await page.locator('.lecture-detail').first().getAttribute('id');
    await page.goto(file('chapter-1.html')+'#'+sectionId);
    assert.ok(await page.locator('#'+sectionId).evaluate(el => el.open));
    await inspect(page,'离线直达章节推导');
    report.disclosures.push({width, offline:true, pointer:true, keyboard:true, reducedMotion:true, interruptedMotion:true, decisionLink:true, lectureLink:true});
  } finally { await context.close(); }
}

async function runRoutes(page, origin, width, sampleQuestion) {
  await page.setViewportSize({ width, height: width === 1440 ? 960 : 844 });
  await page.emulateMedia({ reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
  await visit(page, origin, 'index.html');
  await inspect(page, '首页');
  await snap(page, 'home');
  await drag(page, page.locator('#surface-s'), page.locator('#surface-plot svg'));
  await page.locator('#search-open').click();
  await page.locator('#search-input').fill(sampleQuestion.id);
  assert.equal(await page.locator('#search-results a').first().getAttribute('href'), `q-${sampleQuestion.id}.html`);
  await page.locator('#search-close').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#search-dialog').evaluate(el => el.open), false);
  await page.locator('main a[href="map.html"]').first().click();
  await inspect(page, '知识图谱');
  assert.equal(await page.locator('.chapter-list a').count(), 8);
  await page.locator('[data-node="6"]:visible').click();
  assert.equal(await page.locator('#node-info a').getAttribute('href'), 'chapter-6.html');
  assert.match(await page.locator('#node-info').innerText(), /抽样分布/);
  assert.ok(await page.locator('.edges > .related').count() > 0);
  if (width === 1440) await snap(page, 'map');
  await page.locator('.chapter-list a').first().click();
  await page.goBack();
  assert.equal(stateName(page), 'map.html');
  await page.goForward();
  assert.equal(stateName(page), 'chapter-1.html');
  action(`${width}px：从地图进入章节，浏览器后退与前进均定位正确。`);
  for (let i = 1; i <= 8; i++) {
    await visit(page, origin, `chapter-${i}.html`);
    await inspect(page, '章节');
    if (i === 1) {
      await page.locator('[data-direction="1"]').click();
      assert.equal(await page.locator('.guide-step:visible').getAttribute('data-step'), '2');
      await page.reload();
      assert.equal(await page.locator('.guide-step:visible').getAttribute('data-step'), '2');
      await page.locator('[data-direction="-1"]').click();
    }
    const blocks = page.locator('.lecture-detail');
    assert.ok(await blocks.count() > 0);
    await page.locator('#toggle-all').click();
    assert.equal(await page.locator('.lecture-detail[open]').count(), await blocks.count());
    await inspect(page, '全部推导展开');
    if ((i === 1 && width === 1440) || (i === 6 && width !== 1440)) {
      await page.locator('#guide').scrollIntoViewIfNeeded();
      await snap(page, `chapter-${i}`);
    }
    await page.locator('#toggle-all').click();
    await page.waitForFunction(() => !document.querySelector('.lecture-detail[open]'));
    assert.equal(await page.locator('.lecture-detail[open]').count(), 0);
  }
  for (let i = 1; i <= 4; i++) {
    await visit(page, origin, `lab-${i}.html`);
    const lab = page.locator('[data-prob-lab]');
    const slider = lab.locator('input[type=range]').first();
    const graph = lab.locator('svg[data-chart]').first();
    await drag(page, slider, graph);
    const prev = await slider.inputValue();
    await slider.focus();
    await slider.press('ArrowLeft');
    assert.notEqual(await slider.inputValue(), prev, '方向键调节滑杆');
    await lab.locator('details summary').click();
    await slider.press('ArrowRight');
    assert.ok(await lab.locator('details[data-explanation]').evaluate(el => el.open), '改变参数后应保留已展开的推导');
    const explanation = lab.locator('details[data-explanation] .fold-panel');
    await explanation.waitFor({state:'visible'});
    assert.ok(await explanation.locator('.katex').count() > 0);
    await inspect(page, '鼠标拖动、键盘与完整推导');
    action(`${width}px：实验 ${i} 真实拖动改变 SVG，方向键改变参数。`);
    if (width === 1440 || (width === 390 && [2, 3].includes(i)) || (width === 320 && i === 4)) {
      await lab.locator('details summary').click();
      await page.locator('#experiment').evaluate(el => el.scrollIntoView({ block: 'start' }));
      await snap(page, `lab-${i}`);
    }
  }
  await visit(page, origin, 'rescue.html#decision');
  assert.equal(await page.locator('#pivots .formula-grid > div').count(), 6);
  let result = await selectCase(page, '双总体', '均值差', '未知但相等', '右侧');
  assert.match(await result.innerText(), /合并方差/);
  result = await selectCase(page, '双总体', '方差比', '独立正态样本', '左侧');
  assert.match(await result.innerText(), /方差比 F/);
  await inspect(page, '动态决策树');
  if (width !== 320) {
    await page.locator('#decision').evaluate(el => el.scrollIntoView({ block: 'start' }));
    await snap(page, 'decision');
  }
  await visit(page, origin, 'practice.html');
  const rows = page.locator('.problem-row');
  assert.ok(await rows.count() >= 60);
  await inspect(page, '真题库');
  if (width !== 320) await snap(page, 'practice');
  const example = await rows.first().evaluate(el => ({ ...el.dataset }));
  for (const key of ['chapter', 'type', 'difficulty']) await page.locator('#'+key).selectOption(example[key]);
  const visible = page.locator('.problem-row:visible');
  const filtered = await visible.evaluateAll(nodes => nodes.map(el => ({ ...el.dataset })));
  assert.ok(filtered.length && filtered.length < await rows.count());
  assert.ok(filtered.every(p => ['chapter', 'type', 'difficulty'].every(k => p[k] === example[k])));
  await page.locator('#clear-filters').click();
  assert.equal(await visible.count(), await rows.count());
  action(`${width}px：题库按章节、题型、难度联合筛选并复位。`);
  await visit(page, origin, `q-${sampleQuestion.id}.html`);
  await page.locator('[data-reveal=answer] summary').click();
  await inspect(page, '直接查看完整解析');
  if (width !== 390) {
    await page.locator('#solution').evaluate(el => el.scrollIntoView({ block: 'start' }));
    await snap(page, 'answer');
  }
}

async function submitAnswer(page, question, correct) {
  if (question.numeric) {
    const n = Number(question.numeric.value);
    const v = correct ? n : n + Math.max(100, 2 * (question.numeric.tolerance ?? 1e-6));
    await page.locator('#response').fill(String(v));
  } else {
    const index = correct ? question.correctIndex : (question.correctIndex + 1) % question.choices.length;
    await page.locator('input[name=response]').nth(index).check();
  }
  await page.locator('#answer-form button[type=submit]').click();
}
async function studyRecords(page, origin, questions, written) {
  await page.evaluate(() => localStorage.clear());
  const [first, hinted, revealed] = questions;
  assert.ok(revealed, '覆盖三种作答路径需要三道自动判分题');
  await visit(page, origin, `q-${first.id}.html`);
  await submitAnswer(page, first, false);
  await page.reload();
  await submitAnswer(page, first, true);
  await inspect(page, '错后刷新并订正');
  await visit(page, origin, `q-${hinted.id}.html`);
  await page.locator('[data-reveal=hint1] summary').click();
  await page.locator('[data-reveal=hint2] summary').click();
  await submitAnswer(page, hinted, true);
  await page.locator('#master-toggle').click();
  await page.reload();
  await inspect(page, '使用提示后答对并刷新');
  await visit(page, origin, `q-${revealed.id}.html`);
  await page.locator('[data-reveal=answer] summary').click();
  await submitAnswer(page, revealed, true);
  await inspect(page, '看过答案后首次答对');
  await visit(page, origin, `q-${written.id}.html`);
  await page.locator('#working').fill('已在纸上完成列式，准备核对。');
  await page.locator('#save-work').click();
  await page.reload();
  assert.equal(await page.locator('#working').inputValue(), '已在纸上完成列式，准备核对。');
  const records = await page.evaluate(() => JSON.parse(localStorage.getItem('probstat-atlas.study.v1')).records);
  assert.equal(records[first.id].first.correct, false);
  assert.equal(records[first.id].first.independent, true);
  assert.equal(records[first.id].attempts, 2);
  assert.equal(records[first.id].lastCorrect, true);
  assert.ok(records[hinted.id].hint1 && records[hinted.id].hint2);
  assert.equal(records[hinted.id].first.independent, false);
  assert.equal(records[hinted.id].first.correct, true);
  assert.equal(records[revealed.id].answer, true);
  assert.equal(records[revealed.id].first.independent, false);
  assert.equal(records[revealed.id].first.correct, true);
  assert.equal(records[written.id].first.correct, null);
  await visit(page, origin, 'q-P10.html');
  const parts = page.locator('#answer-form .field-grid input');
  assert.equal(await parts.count(), 2);
  await parts.nth(0).fill('0.63');
  await parts.nth(1).fill('1/7');
  await page.locator('#answer-form button[type=submit]').click();
  assert.equal(await parts.nth(1).getAttribute('aria-invalid'), 'true');
  assert.equal(await parts.nth(0).getAttribute('aria-invalid'), 'false');
  await parts.nth(1).fill('2/7');
  await page.locator('#answer-form button[type=submit]').click();
  assert.match(await page.locator('#feedback').innerText(), /各项数值正确/);
  await page.reload();
  assert.equal(await parts.nth(1).inputValue(), '2/7');
  await inspect(page, '分项数值题 · 分数输入与逐项订正');
  await visit(page, origin, 'practice.html');
  assert.equal(await page.locator('#mastery').evaluate(el => el.value), 1);
  await page.locator('#wrong-mode').click();
  assert.ok(await page.locator(`.problem-row[data-id="${first.id}"]:visible`).count(), '错后订正仍可在错题本中复做');
  await page.reload();
  assert.equal(await page.locator('#wrong-mode').getAttribute('aria-pressed'), 'true');
  assert.ok(await page.locator(`.problem-row[data-id="${first.id}"]:visible`).count());
  action('验证首次独立答错后订正、提示后首次答对、直接看解析后首次答对、纸笔自评草稿、刷新后的错题本及手动掌握度。');
  return [first.id, hinted.id, revealed.id];
}

try {
  const origin = await localOrigin();
  const contents = await Promise.all(['probability', 'statistics'].map(n => readFile(path.join(base, 'data', n + '.json'), 'utf-8').then(JSON.parse)));
  const questions = contents.flat();
  const graded = [...questions.filter(q => Number.isFinite(q.numeric?.value)), ...questions.filter(q => Array.isArray(q.choices) && Number.isInteger(q.correctIndex) && !q.numeric)];
  browser = await chromium.launch(existsSync(chromium.executablePath()) ? {} : { channel: 'chrome' });
  const context = await browser.newContext({ locale: 'zh-CN', timezoneId: 'Asia/Shanghai', serviceWorkers: 'block' });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === origin || ['data:', 'blob:', 'about:'].includes(url.protocol)) return route.continue();
    report.externalRequests.push(url.href);
    return route.abort('internetdisconnected');
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror', e => report.pageErrors.push({ page: stateName(page), message: e.message }));
  page.on('console', m => { if (m.type() === 'error') report.consoleErrors.push({ page: stateName(page), message: m.text() }); });
  page.on('response', res => { if (res.status() >= 400) report.requestFailures.push({ url: res.url(), status: res.status() }); });
  for (const width of [1440, 390, 320]) {
    await runRoutes(page, origin, width, graded[0]);
    await checkOfflineDisclosures(browser,width);
  }
  await page.setViewportSize({ width: 1440, height: 960 });
  const recordIds = await studyRecords(page, origin, graded, questions.find(q => !q.numeric && !q.choices));
  report.recordIds = recordIds;
  const pages = await readdir(dist);
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: width === 320 ? 844 : 960 });
    for (const name of pages.filter(n => /^q-.*\.html$/.test(n))) {
      await visit(page, origin, name);
      await page.locator('[data-reveal=answer] summary').click();
      await inspect(page, '全题逐页 · 展开解析');
    }
  }
  assert.deepEqual(report.externalRequests, []);
  assert.deepEqual(report.requestFailures, []);
  assert.deepEqual(report.pageErrors, []);
  assert.deepEqual(report.consoleErrors, []);
  assert.deepEqual(report.overflows, []);
  report.passed = true;
  console.log(`浏览器验收通过：${report.states.length} 个页面状态、${report.screenshots.length} 张截图；无外域请求、控制台错误、页面异常或水平溢出。`);
} catch (err) {
  report.error = String(err.stack || err);
  throw err;
} finally {
  await browser?.close();
  server?.kill();
  await writeFile(path.join(proofs, 'browser-report.json'), JSON.stringify(report, null, 2) + '\n');
}
