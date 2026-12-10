import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { build } from 'esbuild';
import { chromium } from 'playwright';

// Test the production lab module in isolation, including rare parameter combinations.
const base = fileURLToPath(new URL('../', import.meta.url));
const bundle = await build({
  absWorkingDir: base, entryPoints: ['src/labs.js'], outfile: 'labs-check.js',
  bundle: true, format: 'iife', globalName: 'AtlasLab', write: false
});
const browser = await chromium.launch(existsSync(chromium.executablePath()) ? {} : { channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 780 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setContent('<meta name="viewport" content="width=device-width"><main id="workbench"></main>');
  await page.addStyleTag({ content: bundle.outputFiles.find(f => f.path.endsWith('.css')).text });
  await page.addScriptTag({ content: bundle.outputFiles.find(f => f.path.endsWith('.js')).text });
  const mount = id => page.evaluate(id => {
    window.disposeLab?.();
    window.disposeLab = AtlasLab.mountLab(document.getElementById('workbench'), id);
  }, id);
  const field = key => page.locator(`[data-field="${key}"]`);
  const setRange = (key, value) => field(key).evaluate((el, value) => {
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
  const values = () => page.locator('.lab-readout dd').allTextContents();
  let states = 0;
  const check = async () => {
    const graphics = await page.locator('[data-chart]').evaluateAll(nodes => nodes.map(n => n.outerHTML));
    assert.ok(graphics.length);
    assert.doesNotMatch(graphics.join(''), /NaN|Infinity|undefined/);
    assert.equal(await page.locator('.katex-error').count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    states++;
  };
  await mount(1);
  for (const family of ['binomial', 'poisson', 'exponential', 'normal']) {
    await field('family').selectOption(family);
    for (const mode of ['density', 'cdf']) {
      await field('mode').selectOption(mode);
      const slider = page.locator('input[type=range]').first();
      for (const bound of ['min', 'max']) {
        await setRange(await slider.getAttribute('data-field'), await slider.getAttribute(bound));
        await check();
      }
    }
  }
  await mount(2);
  // References from scipy.stats t/chi2/f.ppf([.025, .975], df...), rounded as in the UI.
  for (const [family, expected] of [
    ['t', ['-2.306', '2.306']], ['chi', ['2.1797', '17.5345']], ['f', ['0.2453', '3.1248']]
  ]) {
    await field('distribution').selectOption(family);
    await field('tail').selectOption('both');
    assert.deepEqual((await values()).slice(1), expected);
    for (const tail of ['left', 'both', 'right']) {
      await field('tail').selectOption(tail);
      for (const alpha of ['0.01', '0.1']) {
        await field('alpha').selectOption(alpha);
        await check();
      }
    }
    await field('alpha').selectOption('0.05');
  }
  await setRange('df', 2);
  await setRange('df2', 4);
  await field('tail').selectOption('both');
  await field('alpha').selectOption('0.01');
  assert.deepEqual((await values()).slice(1), ['0.005', '26.2843']);
  await mount(3);
  // A separate integer implementation in Python reproduces the original 50 samples.
  assert.deepEqual(await values(), ['5.7539', '4.6927', '10']);
  assert.match(await page.locator('.lab-chartbox').last().textContent(), /50 组中有 44 组/);
  for (const shown of [1, 16, 50]) {
    await setRange('shown', shown);
    await check();
  }
  await page.locator('[data-action=resample]').click();
  assert.notEqual((await values())[1], '4.6927');
  await mount(4);
  assert.equal((await values())[1], '0.2894');
  await setRange('delta', 2);
  await setRange('n', 100);
  await setRange('alpha', .2);
  // scipy.stats.norm.cdf(norm.ppf(.8)-2*sqrt(100))
  assert.equal((await values())[1], '4.12e-82');
  await check();
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 760 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const id of [1, 2, 3, 4]) {
      await mount(id);
      await page.locator('[data-explanation] summary').click();
      await check();
    }
  }
  assert.deepEqual(errors, []);
  console.log(`实验室回归通过 · ${states} 个参数与视口状态，四个实验室全部通过。`);
} finally {
  await browser.close();
}
