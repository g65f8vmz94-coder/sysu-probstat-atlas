import MarkdownIt from 'markdown-it';
import katex from 'katex';
const md=new MarkdownIt({html:false, linkify:false, breaks:false});
export const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export const mathAudit=new Map();
export function formula(tex,display=false){
 const key=(display?'D':'I')+tex;
 if(!mathAudit.has(key)){
  try{mathAudit.set(key,katex.renderToString(tex,{displayMode:display,throwOnError:true,strict:'error',output:'htmlAndMathml',trust:false}));}
  catch(e){throw Error('公式解析失败 '+tex+' '+e.message);}
 }
 return mathAudit.get(key);
}
export function rich(input,block=false){
 let stash=[];
 // Protect math before Markdown interprets matrix ampersands, vertical bars, or underscores.
 const source=String(input).replace(/\r\n/g,'\n').replace(/\$\$([\s\S]*?)\$\$|\$([^\n$]+?)\$/g,(all,d,i)=>{
  const tex=(d??i).trim();if(!tex)throw Error('空公式 '+input);
  stash.push(formula(tex,d!==undefined));return 'MATHREFZ'+(stash.length-1)+'ZEND';
 });
 if(source.includes('$'))throw Error('未闭合公式 '+source.slice(Math.max(0,source.indexOf('$')-65),source.indexOf('$')+90));
 return (block?md.render(source):md.renderInline(source)).replace(/MATHREFZ(\d+)ZEND/g,(_,i)=>stash[Number(i)])
 .replaceAll('<table>','<div class="table-wrap" tabindex="0"><table>').replaceAll('</table>','</table></div>');
}

