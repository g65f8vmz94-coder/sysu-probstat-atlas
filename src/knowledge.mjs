import {chapters} from './course.mjs';
export const prerequisites=[[],[1],[2],[2,3],[4],[2,4],[5,6],[6,7]];
function diagram(tall){
 const points=tall?[[65,35],[65,105],[220,105],[145,175],[63,245],[225,245],[145,315],[145,385]]:
 [[71,100],[218,100],[356,35],[478,100],[630,36],[630,162],[786,100],[932,100]];
 const size=tall?[292,415]:[1006,202],rw=tall?56:62,rh=17;
 const ident=tall?'narrow':'wide';
 let lines='',nodes='';
 points.forEach(([x,y],i)=>{
  for(const parent of prerequisites[i]){
    const [xx,yy]=points[parent-1];
    const dx=x-xx,dy=y-yy;
    const radius=Math.min(dx?rw/Math.abs(dx):Infinity,dy?rh/Math.abs(dy):Infinity);
    const sx=xx+dx*radius,sy=yy+dy*radius,tx=x-dx*(radius+.026),ty=y-dy*(radius+.026);
    // The 2→6 shortcut follows an outside lane, clear of the digital-characteristics node.
    const route=parent===2&&i===5?(tall?'M65 122 V143 H284 V215 Q284 226 272 228 L250 232':'M218 118 V175 Q218 188 236 188 H561 Q576 188 588 181 L606 173'):
      'M'+sx+' '+sy+' L'+tx+' '+ty;
    lines+='<path data-from="'+parent+'" data-to="'+(i+1)+'" d="'+route+'" marker-end="url(#end-'+ident+')"/>';
  }
  nodes+='<a href="chapter-'+(i+1)+'.html" data-node="'+(i+1)+'" aria-label="第 '+(i+1)+' 章 '+chapters[i].short+'"><rect x="'+(x-rw)+'" y="'+(y-rh)+'" width="'+(2*rw)+'" height="34" rx="5"/><text x="'+x+'" y="'+(y+5)+'" text-anchor="middle">'+(i+1)+' · '+chapters[i].short+'</text></a>';
 });
 return '<svg class="knowledge-svg '+ident+'" viewBox="0 0 '+size.join(' ')+'" role="group" aria-label="八章知识依赖，从先修章节指向后续章节"><defs><marker id="end-'+ident+'" viewBox="0 0 10 8" refX="9" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 4L0 8" fill="#869e8b"/></marker></defs><g class="edges">'+lines+'</g>'+nodes+'</svg>';
}
export function network(){return '<section class="knowledge-network"><h2>章节之间怎样衔接？</h2><p>箭头从先修知识指向使用它的章节。点选章节，可查看上下游关系。</p>'+diagram(false)+diagram(true)+'<div id="node-info" aria-live="polite"></div></section>'}
export function setupNetwork(){
 const info=document.getElementById('node-info');
 const name=i=>chapters[i-1].short;
 function select(n){
  const prev=prerequisites[n-1],next=prerequisites.flatMap((p,i)=>p.includes(n)?[i+1]:[]);
  document.querySelectorAll('[data-node]').forEach(el=>{el.classList.toggle('current',Number(el.dataset.node)===n);});
  document.querySelectorAll('.edges>[data-from]').forEach(el=>el.classList.toggle('related',Number(el.dataset.to)===n||Number(el.dataset.from)===n));
  info.innerHTML='<div><strong>第 '+n+' 章 · '+chapters[n-1].title+'</strong><p>先修知识　'+(prev.map(name).join('、')||'全书起点')+'<br>后续章节　'+(next.map(name).join('、')||'本书推断路线终点')+'</p></div><a class="btn primary small" href="chapter-'+n+'.html">阅读本章 →</a>';
 }
 document.querySelectorAll('[data-node]').forEach(el=>el.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();select(Number(el.dataset.node));}));
 select(1);
}

