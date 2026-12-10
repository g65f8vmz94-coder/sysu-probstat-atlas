import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {chapters,cn,labs} from '../src/course.mjs';
import {icon} from '../src/figures.mjs';
import {escape,mathAudit} from './render.mjs';
import {home,map,reader,lab,rescue} from './pages.mjs';
import {bank,question,kind} from './practice-pages.mjs';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
process.chdir(root);
const pilot=process.argv.includes('--pilot'), dist=pilot?'.work/pilot':'dist';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const notes=read('data/chapters.json');
const problems=['probability','statistics'].flatMap(name=>{
 const f='data/'+name+'.json'; return pilot&&!fs.existsSync(f)?[]:read(f);
});
const entries=[], search=[];
fs.mkdirSync(dist+'/assets',{recursive:true});
const activePaths=[['map.html','知识图谱'],['lab-1.html','数学实验室'],['practice.html','真题练习'],['rescue.html','考前速查']];
function page(file,title,content,active){
 const logo=`<a class="brand" href="index.html"><span class="logomark"><svg viewBox="0 0 36 36" fill="none" aria-hidden="true"><path d="M4 26c7 0 6-16 13-16s6 16 15 16M4 26c8 0 10-11 16-11s6 11 12 11M4 29h28" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></span><span>概统图谱</span></a>`;
 const header=`<a class="skip" href="#main">跳至正文</a><header class="topbar"><div class="wrap header-in">${logo}<nav aria-label="主导航">${activePaths.map(([url,t],i)=>`<a href="${url}" ${i===active?'aria-current="page"':''}>${t}</a>`).join('')}</nav><button class="search-trigger" id="search-open" aria-haspopup="dialog">${icon('search',17)} <span>搜索</span> <kbd>/</kbd></button></div></header>`;
 const footer=`<footer><div class="wrap footer-in"><span>概统图谱 <i>／</i> 概率论与数理统计</span><a href="map.html">章节目录 ↑</a></div></footer>`;
 const dialog=`<dialog id="search-dialog"><div class="search-top"><label for="search-input">搜索课程内容</label><button id="search-close" aria-label="关闭搜索">×</button></div><input id="search-input" type="search" autocomplete="off" aria-label="搜索章节、定理、实验或题号" placeholder="搜索章节、定理、实验或题号"><div id="search-results" aria-live="polite"></div></dialog>`;
 fs.writeFileSync(path.join(dist,file),`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#f8f8f2"><title>${escape(title)} · 概统图谱</title><link rel="icon" href="assets/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="assets/katex.min.css"><link rel="stylesheet" href="assets/style.css"><link rel="stylesheet" href="assets/client.css"><script defer src="assets/search-index.js"></script><script defer src="assets/client.js"></script></head><body>${header}<div id="storage-note" role="status" hidden>浏览器未允许保存，本次记录只在当前页面有效。</div>${content}${footer}${dialog}</body></html>`);
 entries.push(file);
}
const exams=problems.filter(p=>kind(p).includes('真题')).length;
page('index.html','概率论与数理统计',home(exams),-1);page('map.html','知识图谱',map(),0);
for(const [i,c] of chapters.entries()){
 const n=i+1,url='chapter-'+n+'.html';
 page(url,c.title,reader(n,notes[n]),0);
 search.push({name:c.title,meta:'第'+cn[i]+'章 · '+c.theme,url});
 for(const b of notes[n])search.push({name:b.title,meta:'讲义 · 第'+cn[i]+'章',url:url+'#'+b.id});
}
labs.forEach(([title],i)=>{const url='lab-'+(i+1)+'.html';page(url,title,lab(i+1),1);search.push({name:title,meta:'数学实验 '+(i+1),url})});
page('rescue.html','考前 30 分钟',rescue(),3);page('practice.html','历年真题库',bank(problems),2);
search.push(...[['分布性质 · 均值 方差 矩母函数','distributions'],['抽样分布构造','pivots'],['区间估计 假设检验 决策树','decision']].map(([name,id])=>({name,meta:'考前速查',url:'rescue.html#'+id})));
for(const p of problems){
 let sourceFile=null;
 if(/\.(pdf|docx)$/i.test(p.source)){
  const cached='public/papers/'+path.basename(p.source);
  if(!fs.existsSync(cached))throw Error('缺少随仓库提供的试卷副本：'+cached);
  sourceFile='papers/'+encodeURIComponent(path.basename(p.source));
 }
 const url='q-'+p.id+'.html';page(url,p.id+' '+p.title,question(p,problems,sourceFile),2);
 search.push({name:p.id+' '+p.title,meta:kind(p)+' · 第'+cn[p.chapter-1]+'章 · '+p.number,url});
}
fs.cpSync('public',dist,{recursive:true});
fs.copyFileSync('src/style.css',dist+'/assets/style.css');
fs.mkdirSync(dist+'/licenses',{recursive:true});
for(const dep of ['katex','jstat'])fs.copyFileSync('node_modules/'+dep+'/LICENSE',dist+'/licenses/'+dep+'.txt');
fs.copyFileSync('node_modules/katex/dist/katex.min.css',dist+'/assets/katex.min.css');
fs.cpSync('node_modules/katex/dist/fonts',dist+'/assets/fonts',{recursive:true});
fs.writeFileSync(dist+'/assets/icon.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#1c5543"/><path d="M3 24c8 0 6-17 13-17s5 17 13 17M4 27h24" fill="none" stroke="#fff7df" stroke-width="2"/></svg>');
fs.writeFileSync(dist+'/assets/search-index.js','window.COURSE_INDEX='+JSON.stringify(search)+';');
await build({entryPoints:['src/client.js'],outfile:dist+'/assets/client.js',bundle:true,minify:true,format:'iife',target:'es2020',logLevel:'warning'});
const formulaCount=mathAudit.size;
if(!pilot)fs.writeFileSync('verification/build.json',JSON.stringify({pages:entries.length,formulae:formulaCount,exams,practice:problems.length,chapters:8,labs:4},null,2));
console.log('构建 '+entries.length+' 页，'+formulaCount+' 个不同的公式排版，'+exams+' 道真题。');

