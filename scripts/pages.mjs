import {network} from '../src/knowledge.mjs';
import {chapters,cn,labs} from '../src/course.mjs';
import {surface,icon,miniChart} from '../src/figures.mjs';
import {constructions,distributions,cases,decision} from '../src/reference.mjs';
import {rich,escape,formula} from './render.mjs';
const num=n=>String(n).padStart(2,'0');
const link=(url,label,cls='textlink')=>`<a class="${cls}" href="${url}">${label} ${icon('arrow',16)}</a>`;
export function labCards(){return labs.map(([name,desc],i)=>`<a class="lab-tile" href="lab-${i+1}.html"><div class="lab-tile-top"><span class="overline">实验 ${num(i+1)}</span>${icon('diagonal',16)}</div>${miniChart(i)}<h3>${name}</h3><p>${desc}</p></a>`).join('')}
export function home(exams) {
 const routes=[
  ['nodes','知识图谱','从具体问题出发，连接定理、推导与例题。','map.html'],
  ['pen','历年真题','按考点挑题，把需要复做的题留在错题本。','practice.html'],
  ['timer','考前 30 分钟','对照分布与抽样公式，按条件定位检验。','rescue.html']
 ];
 return `<main id="main" class="wrap home">
 <section class="cover">
   <div class="cover-copy"><div class="eyebrow">中山大学 · 期末复习</div>
   <h1>概率论与<br><em>数理统计</em></h1>
   <p>从随机事件到统计推断，沿八章知识图谱读懂公式，再用历年真题检验自己的推导。</p>
   <div class="cover-actions">${link('map.html','进入知识图谱','btn primary')}<a href="practice.html" class="btn secondary">开始刷题 ${icon('arrow',16)}</a></div>
   <div class="cover-stats"><span><b>8</b> 章讲义</span><span><b>4</b> 个实验</span><span><b>${exams}</b> 道真题</span></div></div>
   <figure class="cover-figure">
     <div class="plate-label"><h2>正态分布族</h2><span class="plate-equation">X ∼ N(0, σ²)</span></div>
     <div id="surface-plot">${surface()}</div>
     <figcaption><div><span class="orange-line"></span><strong>选中截面</strong></div><label>标准差 σ <input id="surface-s" aria-label="封面正态分布标准差" type="range" min=".45" max="1.69" step=".01" value=".95"><output for="surface-s">0.95</output></label></figcaption>
   </figure>
 </section>
 <section class="home-mod"><div class="section-head"><h2>学习路线</h2></div>
   <div class="entry-grid">${routes.map(([g,t,d,url])=>`<a class="entry" href="${url}"><span class="icon-box">${icon(g,23)}</span><h3>${t}</h3><p>${d}</p><span class="entry-arrow">${icon('arrow',17)}</span></a>`).join('')}</div>
 </section>
 <section class="home-mod"><div class="section-head"><h2>数学实验室</h2></div><div class="lab-grid">${labCards()}</div></section>
 </main>`;
}
export function heading(k,title,sub){return `<header class="page-heading"><div class="eyebrow"><i></i>${k}</div><h1>${title}</h1>${sub?'<p>'+sub+'</p>':''}</header>`}
export function map(){return `<main id="main" class="wrap inner">${heading('全书 · 8 章','知识图谱','从事件建模走到参数推断。选择章节可阅读引导案例、完整推导和相关真题。')}
${network()}<div class="section-head"><h2>章节目录</h2></div><div class="chapter-list">${chapters.map((c,i)=>`<a href="chapter-${i+1}.html"><b>${num(i+1)}</b><div><h3>${c.title}</h3><p>${c.theme}</p></div>${icon('arrow')}</a>`).join('')}</div><p class="source-note">课程说明载明期末为闭卷笔试，占总评 60%，覆盖全部章节，各章分值基本平均。讲义沿用盛骤等《概率论与数理统计》（浙大第四版）的章节顺序。</p></main>`}
function cleanTitle(s){return s.replace(/^第[一二三四五六七]部分[：:]\s*/,'').replace(/【例 (\d+)】/g,'例 $1　').replace(/【真题 (\d+)】/g,'真题 $1　')}
export function reader(n,blocks){
 const c=chapters[n-1], first=blocks.find(b=>b.title.startsWith(c.target));
 const tips=c.steps.map(([t,d,m],i)=>`<div class="guide-step" data-step="${i+1}"><span>${num(i+1)}</span><div><h3>${t}</h3><p>${rich(d)}</p><div class="step-math">${rich(m)}</div></div></div>`).join('');
 const sidebar=blocks.filter(b=>b.title.startsWith('§') && !b.title.includes('重点例题')).map(b=>`<a href="#${b.id}">${rich(cleanTitle(b.title.split('（')[0]))}</a>`).join('');
 const last=blocks[blocks.length-1];
 const fold = (attrs, label, body) => `<details ${attrs}><summary class="fold-summary"><span class="fold-label">${label}</span></summary><div class="fold-panel"><div class="fold-body">${body}</div></div></details>`;
 const group = rows => `<div class="fold-group">${rows.join('')}</div>`;
 const lectureParts=[], rows=[];
 for (const block of blocks) {
   const title=rich(cleanTitle(block.title));
   if (block.body) {
     rows.push(fold(`class="fold-row lecture-detail" id="${block.id}"`,title,`<div class="prose">${rich(block.body,true)}</div>`));
   } else {
     if (rows.length) lectureParts.push(group(rows.splice(0)));
     lectureParts.push(`<h3 id="${block.id}" class="reading-divider">${title}</h3>`);
   }
 }
 if (rows.length) lectureParts.push(group(rows));
 const lecture=lectureParts.join('');
 const transfer=n===8?`<section class="homework" id="interval-test"><div class="eyebrow"><i></i> 期末真题迁移 · 新增追问</div><h2>一段置信区间能回答哪两个检验？</h2><p><a href="q-S23.html">2022 期末 B 卷填空第 4 题</a>给出样本均值 9.5、常规双侧 95% 均值区间上限 10.8。先完成原题，再回答这里的追问。</p>${group([fold('class="fold-row"','在 5% 水平下，分别检验总体均值为 10 或 11，结论相同吗？',`<div class="prose"><p>由对称性，下限为 ${rich('$2(9.5)-10.8=8.2$')}。对同一模型、同一枢轴量和同一等尾双侧检验，置信区间由所有未被拒绝的原假设参数值组成。</p><p>10 落在 [8.2, 10.8] 内，未拒绝均值为 10 的假设。11 在区间外，拒绝均值为 11 的假设。原题要求补全区间，这两个检验是本站为第八章增设的迁移练习。</p></div>`)])}</section>`:'';
 const homeworkPages=[
   ['最小编号、期望的存在与变量函数',950,1073],
   ['对称性、瑞利分布与相关性',754,910],
   ['协方差、柯西–施瓦茨不等式与分位数',762,934],
   ['分位数定义续页与中位数',758,319]
 ];
 const homework=n===4?`<section class="homework" id="homework"><h2>第四次概统作业</h2><p>按原图核对题干。独立完成后，用本章的期望、方差与协方差公式检查。</p>${group(homeworkPages.map(([label,width,height],i)=>fold('class="fold-row"',`原图 ${i+1} · ${label}`,`<a href="homework/hw4-${i+1}.jpg"><img loading="lazy" width="${width}" height="${height}" src="homework/hw4-${i+1}.jpg" alt="第四次作业第 ${i+1} 张原题图"></a>`)))}</section>`:'';
 return `<main id="main" class="wrap inner"><a class="back" href="map.html">← 返回知识图谱</a>${heading('第'+cn[n-1]+'章 · '+num(n)+' / 08',c.title,c.theme)}<div class="reader-grid"><aside class="reader-side"><strong>本章导航</strong><a href="#guide">理解线 · 引导案例</a><a href="#lecture">复习线 · 完整讲义</a>${sidebar}<a href="practice.html?chapter=${n}">本章练习 →</a></aside><div class="reader-main"><section class="guide" id="guide"><div class="eyebrow"><i></i> 理解线 · 教学例</div><h2>${c.goal}</h2><div class="givens"><b>已知条件</b><p>${rich(c.case)}</p><small>${rich(c.symbols)}</small></div>${tips}<div class="guide-links"><a href="#${first.id}">查看对应定理 ↓</a><a href="lab-${c.lab}.html">打开相关实验 ↗</a></div></section>${transfer}
 <section class="lecture" id="lecture"><div class="section-head"><div class="eyebrow"><i></i> 复习线</div><h2>完整讲义与推导</h2></div><div class="lecture-tools"><button id="toggle-all" class="btn small secondary">展开全部推导</button><a class="textlink" href="#guide">返回引导案例 ↑</a></div>${lecture}</section>${homework}<p class="source-note">本章来源　${escape(last.source)}</p><div class="guide-links">${link('practice.html?chapter='+n,'练习本章题目')}${link(n===8?'rescue.html':'chapter-'+(n+1)+'.html',n===8?'考前速查':'阅读下一章')}</div></div></div></main>`;
}
export function lab(n){return `<main id="main" class="wrap inner">${heading('数学实验室 · '+num(n)+' / 04',labs[n-1][0],labs[n-1][1])}<nav class="tabbar" aria-label="切换数学实验">${labs.map(([t],i)=>`<a ${i+1===n?'aria-current="page"':''} href="lab-${i+1}.html">${num(i+1)}　${t}</a>`).join('')}</nav><section id="experiment" data-id="${n}"></section><noscript>请启用 JavaScript 以拖动实验参数。<a href="rescue.html">查看静态公式速查</a></noscript></main>`}
export function rescue(){
 const sheets=cases.map((c,i)=>['双侧','右侧','左侧'].map((side,j)=>{
   const v=decision(c,side);
   return `<article class="result-sheet" data-case="${i}" data-side="${side}" ${i||j?'hidden':''}><div class="eyebrow"><i></i> ${c.name} · ${side}</div><h3>${rich('$\\theta='+c.par+'$')}</h3><p>${rich(c.cond)}</p><dl><dt>原假设边界 ${rich('$\\theta=\\theta_0$')} 下的统计量</dt><dd>${formula(v.pivot,true)}</dd><dt>${side}检验的拒绝域</dt><dd>${formula(v.rejection,true)}</dd><dt>对应的 ${rich('$1-\\alpha$')} 置信区间</dt><dd>${formula(v.ci,true)}</dd></dl></article>`;
 }).join('')).join('');
 const columns = ['分布','参数与约定','均值','方差','矩母函数','可加性与变换','应用'];
 const periods = [
   {id:'distributions', time:'0–10 分钟', title:'常见分布性质总表', meta:distributions.length + ' 种分布', body:`<p>矩母函数 ${rich('$M_X(t)=E(e^{tX})$')} 以零点邻域为定义要求。可加性栏假定各变量独立；t 与 F 的矩须满足表中的自由度条件。</p><div class="table-wrap" tabindex="0" role="region" aria-label="常见分布性质总表，可横向滚动"><table class="dist-table"><thead><tr>${columns.map(s=>'<th scope="col">'+s+'</th>').join('')}</tr></thead><tbody>${distributions.map(row=>'<tr>'+row.map((s,j)=>(j?'<td data-property="'+columns[j]+'">':'<th scope="row">')+rich(s)+'</'+(j?'td':'th')+'>').join('')+'</tr>').join('')}</tbody></table></div>`},
   {id:'pivots', time:'10–18 分钟', title:'抽样分布的六个构造', meta:'Z · χ² · t · F', body:`<div class="formula-grid">${constructions.map(([t,d,m],i)=>`<div><small>${num(i+1)}</small><h3>${t}</h3><p>${d}</p><div class="step-math">${rich(m)}</div></div>`).join('')}</div>`},
   {id:'decision', time:'18–30 分钟', title:'区间估计与假设检验决策树', meta:'单总体 · 双总体', body:`<p>全表使用上分位点。${rich('$P(T>q_\\gamma)=\\gamma$')}，对应实验室左侧累计概率的分位数 ${rich('$F^{-1}(1-\\gamma)$')}。下标越小，右尾临界值越大。右侧备择取下置信限，左侧备择取上置信限。</p><div class="decision-grid"><div class="filter-panel" id="decision-form"><label>总体数<select id="pop"><option>单总体</option><option>双总体</option></select></label><label>待推断参数<select id="target"><option>均值</option><option>方差</option></select></label><label>题设条件<select id="variance"><option>方差已知</option><option>方差未知</option></select></label><label>备择方向<select id="tail"><option>双侧</option><option>右侧</option><option>左侧</option></select></label></div><div id="decision-result" aria-live="polite">${sheets}</div></div>`}
 ];
 const rows = periods.map(({id, time, title, meta, body}) => `<details id="${id}" class="fold-row rescue-period"${id === 'decision' ? ' open' : ''}>
   <summary class="fold-summary"><span class="fold-time">${time}</span><span class="fold-label">${title}</span><span class="fold-meta">${meta}</span></summary>
   <div class="fold-panel"><div class="fold-body">${body}</div></div>
 </details>`).join('');
 return `<main id="main" class="wrap inner rescue-page">${heading('考前复习','30 分钟急救速查','先辨认模型，再检查抽样条件，最后由备择假设确定尾侧。')}
   <div class="fold-group rescue-list" role="group" aria-label="三个复习时段">${rows}</div>
 </main>`;
}
