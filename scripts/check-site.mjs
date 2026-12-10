import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import katex from 'katex';
import * as course from '../src/course.mjs';
import { cases, constructions, decision, distributions } from '../src/reference.mjs';
import { rich } from './render.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = path.join(root, 'dist');
const json = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const problems = [...json('data/probability.json'), ...json('data/statistics.json')];
const notes = json('data/chapters.json');
const report = {
  passed: false, timestamp: new Date().toISOString(),
  pages: 0, chapters: 0, problems: 0, lectureSections: 0, experiments: 0,
  sourceFormulaOccurrences: 0, renderedFormulaOccurrences: 0, distinctFormulaeParsed: 0,
  htmlLinksAndResources: 0, cssResources: 0, searchEntries: 0, pdfPageLinks: 0,
  errors: []
};
const checks = {};
const checked = (group, detail, valid) => {
  const result = checks[group] ??= { assertions: 0, failures: 0 };
  result.assertions++;
  if (!valid) {
    result.failures++;
    report.errors.push({ group, detail });
  }
};
const origin = 'https://offline.invalid/';
const pages = new Map();
const mathCache = new Map();
const deferredLinks = [];
const pdfTargets = new Map();
const placeholder = /\b(?:TODO|FIXME|TBD|Lorem ipsum)\b|待(?:填写|补充|完善|接入|开发)|占位(?:文案|内容|示例)|敬请期待|即将上线/i;
const markdownResidue = /MATHREFZ\d+ZEND|(?:^|\n)\s{0,3}#{1,6}\s+\S|\*\*[^*\n]+\*\*|\[[^\]\n]+\]\([^)\n]+\)|(?:^|\n)\s*\|[ \-:|]{4,}\||(?:^|\n)\s*\x60{3}/;
const rawTex = /(?<!\\)\$|\\(?:frac|dfrac|sqrt|begin|operatorname|mathbb|mathbf)\b/;

function validateFormula(tex, display, where) {
  const key = (display ? 'D' : 'I') + tex;
  if (!mathCache.has(key)) {
    try {
      katex.renderToString(tex, { displayMode: display, strict: 'error', throwOnError: true, trust: false });
      mathCache.set(key, '');
    } catch (error) {
      mathCache.set(key, error.message);
    }
  }
  const error = mathCache.get(key);
  checked('katex', where + (error ? ' · ' + error : ''), !error);
}

function sourceText(value, where) {
  checked('sourceCopy', where, !placeholder.test(value));
  let opening = null;
  const found = [];
  for (const mark of value.matchAll(/(?<!\\)\$\$?/g)) {
    if (!opening) {
      opening = mark;
      continue;
    }
    const same = opening[0] === mark[0];
    const fragment = value.slice(opening.index + opening[0].length, mark.index).trim();
    checked('delimiters', where + ' · 混用行内与行间定界符', same);
    checked('delimiters', where + ' · 空公式或行内公式跨行', fragment && (opening[0] === '$$' || !fragment.includes('\n')));
    if (same && fragment) {
      validateFormula(fragment, opening[0] === '$$', where);
      report.sourceFormulaOccurrences++;
      found.push(fragment);
    }
    opening = null;
  }
  checked('delimiters', where + ' · 缺少闭合定界符', !opening);
  return found;
}

function inspectValues(value, where) {
  if (typeof value === 'string') return sourceText(value, where);
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, child]) => inspectValues(child, where + '.' + key));
}

function listFiles(folder) {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(folder, entry.name);
    return entry.isDirectory() ? listFiles(file) : [file];
  });
}

function inspectPage(file) {
  const $ = load(fs.readFileSync(path.join(dist, file), 'utf8'));
  const ids = new Set();
  for (const el of $('[id]').toArray()) {
    const id = $(el).attr('id');
    checked('dom', file + ' · 重复或空 id ' + id, id && !ids.has(id));
    ids.add(id);
  }
  const math = new Set();
  $('annotation[encoding="application/x-tex"]').each((_, el) => {
    const tex = $(el).text().trim();
    validateFormula(tex, Boolean($(el).closest('.katex-display').length), file);
    math.add(tex);
    report.renderedFormulaOccurrences++;
  });
  checked('dom', file + ' · KaTeX 错误节点或公式缺少 TeX 注释',
    !$('.katex-error').length && $('.katex').length === $('annotation[encoding="application/x-tex"]').length);
  for (const attr of ['href', 'src', 'poster']) {
    $('[' + attr + ']').each((_, el) => deferredLinks.push([file, $(el).attr(attr), 'html']));
  }
  $('[srcset]').each((_, el) => {
    for (const candidate of $(el).attr('srcset').split(',')) {
      deferredLinks.push([file, candidate.trim().split(/\s+/)[0], 'html']);
    }
  });
  pages.set(file, { ids, math, $ });
}

function inspectVisibleText(file, $) {
  const body = $('body').clone();
  body.find('.katex,script,style,svg,math,code,pre').remove();
  for (const el of body.find('*').toArray()) {
    const node = $(el);
    const directText = node.contents().toArray().filter(child => child.type === 'text').map(child => child.data).join(' ');
    const attrs = ['alt', 'title', 'placeholder', 'aria-label'].map(key => node.attr(key) || '').join(' ');
    checked('publishedCopy', file + ' · ' + (directText + attrs).slice(0,110), !placeholder.test(directText+' '+attrs));
    checked('renderedMarkup', file + ' · ' + directText.slice(0,150), !markdownResidue.test(directText) && !rawTex.test(directText));
  }
}

function resolveLink(file, ref, kind) {
  if (kind === 'html') report.htmlLinksAndResources++;
  if (kind === 'css') report.cssResources++;
  const where = file + ' → ' + ref;
  if (/^data:/i.test(ref) && kind !== 'search') return;
  let url;
  try {
    url = new URL(ref, new URL(file, origin));
  } catch {
    checked('localLinks', where, false);
    return;
  }
  if (!ref?.trim() || url.origin !== new URL(origin).origin) {
    checked('localLinks', where + ' · 空引用或需要外部服务', false);
    return;
  }
  const relative = decodeURIComponent(url.pathname.slice(1)) || 'index.html';
  const target = path.resolve(dist, relative);
  const inside = target.startsWith(dist + path.sep);
  const exists = inside && fs.existsSync(target) && fs.statSync(target).isFile() && fs.statSync(target).size > 0;
  checked('localLinks', where, exists);
  if (!exists || !url.hash) return;
  const hash = decodeURIComponent(url.hash.slice(1));
  if (relative.endsWith('.html')) {
    checked('anchors', where, pages.get(relative)?.ids.has(hash));
  } else if (relative.toLowerCase().endsWith('.pdf')) {
    const page = /^page=(\d+)$/.exec(hash);
    checked('pdfPages', where + ' · 无效 PDF 页码锚点', !!page);
    if (page) {
      const items = pdfTargets.get(relative) || [];
      items.push([Number(page[1]), where]);
      pdfTargets.set(relative,items);
    }
  }
}

function inspectPdfPages() {
  if (!pdfTargets.size) return;
  const python = fs.existsSync(path.join(root,'.venv/bin/python')) ? path.join(root,'.venv/bin/python') : 'python3';
  const code = [
    'import json, sys',
    'import pymupdf',
    'files = json.load(sys.stdin)',
    'counts = {}',
    'for filename in files:',
    '    with pymupdf.open(filename) as pdf:',
    '        counts[filename] = len(pdf)',
    'print(json.dumps(counts, ensure_ascii=False))'
  ].join('\n');
  const result = spawnSync(python, ['-c', code], {
    cwd: dist, input: JSON.stringify([...pdfTargets.keys()]), encoding: 'utf8'
  });
  if (result.status !== 0) {
    checked('pdfPages', 'PyMuPDF 无法打开引用的原卷。' + (result.stderr || result.error || ''), false);
    return;
  }
  const counts = JSON.parse(result.stdout);
  for (const [name,links] of pdfTargets) {
    for (const [n,where] of links) {
      report.pdfPageLinks++;
      checked('pdfPages', where + ' · 总页数 ' + counts[name], n >= 1 && n <= counts[name]);
    }
  }
}

function checkFormulaCoverage(raw, output, where) {
  for (const text of raw.matchAll(/\$\$([\s\S]*?)\$\$|\$([^\n$]+)\$/g)) {
    checked('contentMapped', where + ' · 未找到排版后的公式 ' + text[0].slice(0,70),
      output.has((text[1] ?? text[2]).trim()));
  }
}

function contentText(node) {
  // Use the MathML source annotation as a formula's identity. Presentation spans
  // contain extra spacing glyphs and a second copy of the mathematical text.
  const $ = load(node, {}, false);
  $('.katex').each((_, el) => $(el).replaceWith(
    $('<span>').text($(el).find('annotation[encoding="application/x-tex"]').text())
  ));
  return $.root().text().replace(/\s+/g,' ').trim();
}

function checkRichText(raw, element, where) {
  checked('contentMapped', where + ' · 来源正文与生产页面不一致',
    element?.length && contentText(element.html()) === contentText(rich(raw, true)));
}

function inspectCourse() {
  inspectValues(course, 'src/course.mjs');
  inspectValues({ distributions, constructions, cases }, 'src/reference.mjs');
  for (const [index, c] of cases.entries()) {
    for (const side of ['左侧', '双侧', '右侧']) {
      for (const tex of Object.values(decision(c, side))) {
        validateFormula(tex, true, '决策树 ' + index + ' ' + side);
        report.sourceFormulaOccurrences++;
      }
    }
  }
  const labSource = fs.readFileSync(path.join(root,'src/labs.js'),'utf8');
  for (const match of labSource.matchAll(/\br\x60([^\x60]+)\x60/g)) {
    validateFormula(match[1], true, 'src/labs.js');
    report.sourceFormulaOccurrences++;
  }
  inspectValues(notes, 'data/chapters.json');
  inspectValues(problems, 'data/probability.json + data/statistics.json');

  checked('coverage', '章节数与实验数', Object.keys(notes).length===8 && course.chapters.length===8 && course.labs.length===4);
  for (const [n, sections] of Object.entries(notes)) {
    const file='chapter-'+n+'.html', page=pages.get(file);
    checked('coverage',file,!!page);
    if (!page) continue;
    report.chapters++;
    for (const section of sections) {
      report.lectureSections++;
      checked('coverage', file+'#'+section.id, page.ids.has(section.id));
      checkFormulaCoverage(section.body, page.math, file+'#'+section.id);
      if (section.body) {
        checkRichText(section.body, page.$('#'+section.id+' .prose'), file+'#'+section.id);
      }
    }
  }
  for (const [i] of course.labs.entries()) {
    const file='lab-'+(i+1)+'.html';
    const el=pages.get(file)?.$('#experiment');
    checked('coverage',file,el?.attr('data-id')===String(i+1));
    if (el?.length) report.experiments++;
  }
  const bank=pages.get('practice.html');
  const bankIds=new Set(bank?.$('.problem-row').toArray().map(el=>bank.$(el).attr('data-id')));
  checked('coverage','题库目录、独立题页与数据数量一致',bankIds.size===problems.length && [...pages.keys()].filter(x=>/^q-.+\.html$/.test(x)).length===problems.length);
  const sourceChapters=new Set(problems.map(p=>p.chapter));
  checked('coverage','八章均有练习',sourceChapters.size===8 && [...sourceChapters].every(n=>Number.isInteger(n)&&n>=1&&n<=8));
  for (const p of problems) {
    const file='q-'+p.id+'.html', page=pages.get(file);
    checked('coverage',file+' · 题页或目录缺失',bankIds.has(p.id) && !!page);
    if (!page) continue;
    report.problems++;
    const { $,math }=page;
    for (const text of [p.question,...p.hints,...p.solution,p.answer]) checkFormulaCoverage(text,math,file);
    checked('coverage',file+' · 缺少题面或解析',!!$('.question-stem').text().trim() && !!$('#solution').text().trim());
    checkRichText(p.question,$('.question-stem'),file+' 题面');
    p.hints.forEach((text,i)=>checkRichText(text,$('[data-reveal="hint'+(i+1)+'"] > .fold-panel > .fold-body > p'),file+' 提示 '+(i+1)));
    const steps=$('.solution-step > div');
    checked('contentMapped',file+' · 解析步骤数',steps.length===p.solution.length);
    p.solution.forEach((text,i)=>checkRichText(text,steps.eq(i),file+' 解析 '+(i+1)));
    const conclusion=$('.answer-result').clone();
    conclusion.children('b').first().remove();
    checkRichText(p.answer,conclusion,file+' 结论');
    if (/\.(pdf|docx)$/i.test(p.source)) {
      const href=$('.question-side a').first().attr('href') || '';
      const expected='papers/'+p.source+(p.source.toLowerCase().endsWith('.pdf')?'#page='+p.page:'');
      checked('sourceLocator',file+' · '+expected,!!href && decodeURIComponent(href)===expected);
    }
  }
  for (const file of ['index.html','map.html','rescue.html','practice.html']) checked('coverage',file,pages.has(file));
}

function inspectSearch() {
  const code = fs.readFileSync(path.join(dist,'assets/search-index.js'),'utf8');
  const assignment = /^window\.COURSE_INDEX\s*=\s*([\s\S]+?);?\s*$/.exec(code);
  if (!assignment) throw Error('搜索索引格式无效');
  const entries = JSON.parse(assignment[1]);
  const targets=new Set();
  for (const row of entries) {
    report.searchEntries++;
    checked('searchIndex','缺少搜索名称或类别',row.name?.trim() && row.meta?.trim());
    resolveLink('index.html',row.url,'search');
    targets.add(row.url);
  }
  for (const [n, sections] of Object.entries(notes)) {
    const page='chapter-'+n+'.html';
    for (const target of [page,...sections.map(s=>page+'#'+s.id)]) checked('searchIndex', target,targets.has(target));
  }
  for (const p of problems) checked('searchIndex',p.id,targets.has('q-'+p.id+'.html'));
  for (let n=1;n<=4;n++) checked('searchIndex','实验 '+n,targets.has('lab-'+n+'.html'));
}

try {
  const files=listFiles(dist);
  for (const absolute of files.filter(f=>f.endsWith('.html'))) inspectPage(path.relative(dist,absolute));
  report.pages=pages.size;
  for (const [file,{$}] of pages) inspectVisibleText(file,$);
  for (const [file,ref,kind] of deferredLinks) resolveLink(file,ref,kind);
  for (const absolute of files.filter(f=>f.endsWith('.css'))) {
    const css=fs.readFileSync(absolute,'utf8');
    for (const match of css.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/gi)) {
      resolveLink(path.relative(dist,absolute),match[2],'css');
    }
  }
  inspectCourse();
  inspectSearch();
  inspectPdfPages();
} catch(error) {
  checked('execution',error.stack || error.message,false);
}
report.distinctFormulaeParsed=mathCache.size;
report.checks=checks;
report.passed=report.errors.length===0;
fs.mkdirSync(path.join(root,'verification'),{recursive:true});
fs.writeFileSync(path.join(root,'verification/static.json'),JSON.stringify(report,null,2)+'\n');
console.log('静态核验',report.passed?'通过':'未通过','·',report.pages,'页 ·',report.distinctFormulaeParsed,'种公式排版 ·',report.searchEntries,'条搜索目标 ·',report.errors.length,'处错误');
if (!report.passed) {
  for (const e of report.errors.slice(0,12)) console.error(e.group,e.detail);
  process.exitCode=1;
}
