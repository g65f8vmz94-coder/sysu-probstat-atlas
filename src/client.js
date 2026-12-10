import {setupNetwork} from './knowledge.mjs';
import {mountLab} from './labs.js';
import {surface} from './figures.mjs';
import {cases} from './reference.mjs';
import {isExpanded, setAllExpanded, setupDisclosures} from './disclosure.js';
import './disclosure.css';
import './rescue.css';
import katex from 'katex';

const $ = id=>document.getElementById(id);
const storageKey='probstat-atlas.study.v1';
let memory={records:{}, guides:{}}, persistent=true;
function read(){
 try{
   const value=JSON.parse(localStorage.getItem(storageKey)||'null');
   if(value?.records && typeof value.records==='object')memory={guides:{},...value};
 }catch{persistent=false}
 return memory;
}
function save(){
 try{localStorage.setItem(storageKey,JSON.stringify(memory));}
 catch{persistent=false;}
 $('storage-note').hidden=persistent;
}
read();
$('storage-note').hidden=persistent;
function rec(id){return memory.records[id]||={attempts:0,wrong:false,master:false}}
function change(id,fn){read(); const r=rec(id);fn(r);save();return r}
function safeRich(element,str){
 for(const [i,s] of str.split(/\$([^$]+)\$/g).entries()){
  if(i%2){const m=document.createElement('span');katex.render(s,m,{throwOnError:true});element.append(m);}
  else element.append(document.createTextNode(s));
 }
}
function setupSearch(){
 const dlg=$('search-dialog'), field=$('search-input'), result=$('search-results');
 function render(){
   const words=field.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
   const matches=window.COURSE_INDEX.filter(x=>words.every(w=>(x.name+x.meta).toLowerCase().includes(w))).slice(0,30);
   result.replaceChildren();
   if(!matches.length){result.textContent='没有匹配的内容。可改用章名、题号或公式名称。';return}
   for(const hit of matches){
    const a=document.createElement('a'), title=document.createElement('strong'), sub=document.createElement('small');
    a.href=hit.url;safeRich(title,hit.name);sub.textContent=hit.meta;a.append(title,sub);result.append(a);
   }
 }
 function open(){if(dlg.open)return;dlg.showModal();render();field.focus();}
 $('search-open').onclick=open;$('search-close').onclick=()=>dlg.close();
 dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close();if(e.target.closest('#search-results a'))dlg.close()});
 field.addEventListener('input',render);
 document.addEventListener('keydown',e=>{if(e.key==='/'&&!dlg.open&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest('input,textarea,select,[contenteditable]')){e.preventDefault();open()}});
}
function setupReader(){
 const btn=$('toggle-all'), blocks=[...document.querySelectorAll('.lecture-detail')], steps=[...document.querySelectorAll('.guide-step')];
 const key=location.pathname.split('/').pop();
 const control=document.createElement('div'); control.className='guide-controls';
 control.innerHTML='<button class="btn secondary small" data-direction="-1">← 上一步</button><span role="status"></span><button class="btn secondary small" data-direction="1">下一步 →</button>';
 steps.at(-1).after(control);
 let index=0;
 function show(i){
   index=Math.max(0,Math.min(steps.length-1,i));
   steps.forEach((step,j)=>step.hidden=j!==index);
   control.querySelector('span').textContent=(index+1)+' / '+steps.length;
   control.querySelector('[data-direction="-1"]').disabled=index===0;
   control.querySelector('[data-direction="1"]').disabled=index===steps.length-1;
 }
 control.onclick=e=>{const b=e.target.closest('button');if(!b)return;show(index+Number(b.dataset.direction));read();memory.guides[key]=index;save();history.replaceState(null,'','#step-'+(index+1))};
 function navigate(){
  const hash=location.hash.slice(1), explicit=hash.match(/^step-([1-3])$/);
  if(explicit){show(Number(explicit[1])-1);$('guide').scrollIntoView();}
 }
 show(Number(memory.guides[key])||0);navigate();window.addEventListener('hashchange',navigate);
 function update(){const all=blocks.every(isExpanded);btn.textContent=all?'折叠全部推导':'展开全部推导';btn.setAttribute('aria-expanded',String(all))}
 btn.onclick=()=>{setAllExpanded(blocks,!blocks.every(isExpanded));update()};
 $('lecture').addEventListener('foldchange',update);
 blocks.forEach(el=>el.addEventListener('toggle',update));update();
}
function setupBank(){
 const filters=['chapter','type','difficulty','sourceKind'],params=new URLSearchParams(location.search);
 filters.forEach(id=>{if(params.has(id))$(id).value=params.get(id)});
 let wrong=params.get('mode')==='wrong';
 function draw(write){
   const records=read().records, rows=[...document.querySelectorAll('.problem-row')];
   let count=0;
   for(const row of rows){
    const r=records[row.dataset.id]||{},ok=(!wrong||r.wrong)&&filters.every(id=>!$(id).value||row.dataset[id]===$(id).value);
    row.hidden=!ok;if(ok)count++;
    row.querySelector('.item-status').textContent=r.wrong?'错题':r.master?'已掌握':'';
   }
   $('result-count').textContent=count+' 道';$('empty-state').hidden=count!==0;
   const mastered=rows.filter(row=>records[row.dataset.id]?.master).length;
   $('mastered-count').textContent=mastered+' / '+rows.length;$('mastery').value=mastered;
   $('wrong-count').textContent=rows.filter(row=>records[row.dataset.id]?.wrong).length;
   $('all-mode').setAttribute('aria-pressed',String(!wrong));$('wrong-mode').setAttribute('aria-pressed',String(wrong));
   if(write){
    const p=new URLSearchParams();filters.forEach(id=>{if($(id).value)p.set(id,$(id).value)});if(wrong)p.set('mode','wrong');
    history.replaceState(null,'',location.pathname+(p.size?'?'+p:''));
   }
 }
 filters.forEach(id=>$(id).onchange=()=>draw(true));
 $('wrong-mode').onclick=()=>{wrong=true;draw(true)};$('all-mode').onclick=()=>{wrong=false;draw(true)};
 $('clear-filters').onclick=()=>{filters.forEach(id=>$(id).value='');wrong=false;draw(true)};
 draw(false);window.addEventListener('pageshow',()=>draw(false));window.addEventListener('storage',()=>draw(false));
}
function parseNumber(value){
 const a=value.trim().match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)(?:\s*\/\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+)))?$/i);
 return a?Number(a[1])/(a[2]===undefined?1:Number(a[2])):NaN;
}
function setupProblem(el){
 const conf=JSON.parse(el.dataset.record),id=conf.id;
 let r=change(id,v=>v.visited=true);
 function display(){
  r=rec(id); const info=[];
  if(r.first)info.push(r.first.correct===null?'已保存纸笔自评作答':(r.first.independent?'首次独立作答':'首次作答前已看提示或答案')+(r.first.correct?'正确':'有误'));
  if(r.attempts>1)info.push('已作答 '+r.attempts+' 次');
  if(r.attempts>1&&r.lastCorrect!=null)info.push(r.lastCorrect?'最近一次正确':'最近一次有误');
  if(r.hint1||r.hint2)info.push('已看提示');if(r.answer)info.push('已看解析');
  $('record-state').textContent=info.length?info.join(' · '):'已打开题目，尚未作答。';
  $('wrong-toggle').textContent=r.wrong?'移出错题本':'加入错题本';
  $('master-toggle').textContent=r.master?'取消已掌握':'标记已掌握';
  $('wrong-toggle').setAttribute('aria-pressed',String(r.wrong));$('master-toggle').setAttribute('aria-pressed',String(r.master));
 }
 const set=fn=>{r=change(id,fn);display()};
 function attempt(correct,value){
  set(v=>{v.first||={correct,independent:!v.answer&&!v.hint1&&!v.hint2,response:value};v.attempts++;v.lastCorrect=correct;v.lastResponse=value;if(correct===false){v.wrong=true;v.master=false}});
 }
 $('wrong-toggle').onclick=()=>set(v=>{v.wrong=!v.wrong;if(v.wrong)v.master=false});
 $('master-toggle').onclick=()=>set(v=>{v.master=!v.master;if(v.master)v.wrong=false});
 function recordReveal(row) {
  const field=row.dataset.reveal;
  if (!rec(id)[field]) set(v=>v[field]=true);
 }
 document.querySelectorAll('[data-reveal]').forEach(row=>{
  row.addEventListener('foldchange',e=>{if(e.detail.expanded)recordReveal(row)});
  row.addEventListener('toggle',()=>{if(isExpanded(row))recordReveal(row)});
 });
 if(conf.mode==='self'){
  const field=$('working');field.value=r.draft??r.lastResponse??'';
  field.oninput=()=>set(v=>v.draft=field.value);
  $('save-work').onclick=()=>{if(!field.value.trim()){$('feedback').textContent='请先写下列式或结论。';field.focus();return}
   attempt(null,field.value);$('feedback').textContent='作答已保存，可展开解析逐步核对，再标记错题或掌握。'};
 }else{
  if(conf.mode==='fields'&&Array.isArray(r.lastResponse)){[...$('answer-form').querySelectorAll('input')].forEach((input,i)=>input.value=r.lastResponse[i]??'')}
  if(conf.mode==='numeric'&&r.lastResponse!=null)$('response').value=r.lastResponse;
  $('answer-form').onsubmit=e=>{
    e.preventDefault();let correct,value;
    if(conf.mode==='numeric'){
      value=$('response').value.trim();const x=parseNumber(value);
      if(!Number.isFinite(x)){$('feedback').textContent='请输入有限数值，或分母非零的分数。';return}
      correct=Math.abs(x-Number(conf.numeric.value))<=Number(conf.numeric.tolerance??1e-6);
    }else if(conf.mode==='fields'){
      const inputs=[...e.currentTarget.querySelectorAll('input')];
      value=inputs.map(input=>input.value.trim());
      const parsed=value.map(parseNumber);
      if(parsed.some(x=>!Number.isFinite(x))){$('feedback').textContent='请检查每一项是否为有限数值或有效分数。';return}
      const matches=parsed.map((x,i)=>Math.abs(conf.fields[i].value-x)<=0.0001);
      inputs.forEach((input,i)=>{input.setAttribute('aria-invalid',String(!matches[i]));input.classList.toggle('needs-review',!matches[i])});
      correct=matches.every(Boolean);attempt(correct,value);
      $('feedback').textContent=correct?'各项数值正确。可继续核对推导与文字结论。':'已加入错题本。请复核第 '+matches.map((ok,i)=>ok?'':(i+1)).filter(Boolean).join('、')+' 项的列式或取值。';
      return;
    }else{value=Number(new FormData(e.currentTarget).get('response'));correct=value===conf.correctIndex}
    attempt(correct,value);$('feedback').textContent=correct?'答案正确。可对照推导，再标记是否掌握。':'答案有误，已加入错题本。可展开第一条提示再试一次。';
  };
 }
 display();
}
function setupDecision(){
 const form=$('decision-form'),pop=$('pop'),t=$('target'),v=$('variance'),side=$('tail');
 function fill(sel,values){
  const previous=sel.value; sel.replaceChildren(...[...new Set(values)].map(s=>new Option(s,s)));if([...sel.options].some(o=>o.value===previous))sel.value=previous;
 }
 function update(){
  const subset=cases.filter(c=>c.group===pop.value);fill(t,subset.map(c=>c.target));fill(v,subset.filter(c=>c.target===t.value).map(c=>c.variance));
  const index=cases.findIndex(c=>c.group===pop.value&&c.target===t.value&&c.variance===v.value);
  document.querySelectorAll('.result-sheet').forEach(s=>s.hidden=Number(s.dataset.case)!==index||s.dataset.side!==side.value);
 }
 form.addEventListener('change',update);update();
}
setupSearch();
if($('surface-s'))$('surface-s').oninput=e=>{const s=Number(e.target.value);$('surface-plot').innerHTML=surface(s);document.querySelector('output[for="surface-s"]').value=s.toFixed(2)};
if($('experiment'))mountLab($('experiment'),Number($('experiment').dataset.id));
if($('toggle-all'))setupReader();
if($('items'))setupBank();
if(document.querySelector('[data-record]'))setupProblem(document.querySelector('[data-record]'));
if($('decision-form'))setupDecision();


if($('node-info'))setupNetwork();
setupDisclosures();
