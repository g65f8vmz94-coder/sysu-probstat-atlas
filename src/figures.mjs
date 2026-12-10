const glyphs={
 curve:'M2 18c5 0 5-13 10-13s5 13 10 13M2 20h20',
 book:'M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1zM12 6v14',
 nodes:'M5 5h5v5H5zM15 15h5v5h-5zM5 15h5v5H5zM7.5 10v5M10 7.5h7.5V15',
 flask:'M9 3h6m-5 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M7 15h10',
 pen:'m4 20 4-1L20 7l-3-3L5 16zM14 7l3 3',
 timer:'M9 2h6m-3 0v3m7 1 2-2M12 8v5l3 2M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 search:'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
 arrow:'M4 12h15m-6-6 6 6-6 6',diagonal:'M6 18 18 6M6 6h12v12',
 layers:'m3 8 9-5 9 5-9 5zm0 5 9 5 9-5M3 17l9 5 9-5',
 mark:'M6 3h12v18l-6-4-6 4z',menu:'M3 7h18M3 12h18M3 17h18',check:'m4 12 5 5L20 6'
};
export function icon(name,size=19){return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="'+glyphs[name]+'"/></svg>'}
export function surface(selected=0.95){
 const p=(x,s,d)=>[250+x*46+(s-.95)*115,202-(s-.95)*83-d*199];
 const vec=v=>v.map(k=>k.toFixed(2)).join(',');
 const norm=(x,s)=>Math.exp(-x*x/(2*s*s))/(s*Math.sqrt(2*Math.PI));
 const coords=(s,flat=false)=>Array.from({length:101},(_,i)=>{let x=-3.6+i*.072;return vec(p(x,s,flat?0:norm(x,s)))});
 const stroke=(s,color,width)=>'<path d="M'+coords(s).join(' L')+'" fill="none" stroke="'+color+'" stroke-width="'+width+'"/>';
 // Shade the actual density surface from its normal; every mesh line is a model coordinate.
 let mesh='', gradients='';
 const xMin=-3.6, xMax=3.6;
 const brightness=(x,s)=>{
  const density=norm(x,s);
  const dx=-x*density/(s*s), ds=density*(x*x/(s*s*s)-1/s);
  const light=(.42*dx-.58*ds+.62)/Math.hypot(dx,ds,1);
  return Math.max(0, Math.min(1, .18+.73*light));
 };
 const shade=l=>'rgb('+[29+160*l,121+110*l,111+107*l].map(Math.round).join(',')+')';
 for(let j=30;j>=0;j--){
  const front=.45+j*.04, back=front+.04, middle=(front+back)/2;
  const gradient='surface-strip-'+j;
  const stops=[];
  for(let k=0;k<=24;k++){
   const x=xMin+(xMax-xMin)*k/24;
   stops.push('<stop offset="'+(100*k/24).toFixed(2)+'%" stop-color="'+shade(brightness(x,middle))+'"/>');
  }
  gradients+='<linearGradient id="'+gradient+'" gradientUnits="userSpaceOnUse" x1="'+p(xMin,middle,0)[0]+'" x2="'+p(xMax,middle,0)[0]+'" y1="0" y2="0">'+stops.join('')+'</linearGradient>';
  const strip=coords(front).concat(coords(back).reverse());
  mesh+='<path d="M'+strip.join(' L')+' Z" fill="url(#'+gradient+')" stroke="url(#'+gradient+')" stroke-width=".65"/>';
  let cross='';
  for(let k=0;k<=16;k++){
   const x=xMin+(xMax-xMin)*k/16;
   cross+='M'+vec(p(x,front,norm(x,front)))+' L'+vec(p(x,back,norm(x,back)));
  }
  mesh+='<path d="'+cross+'" stroke="#285d57" stroke-opacity=".42" stroke-width=".62" fill="none"/>';
  if(j%3===0)mesh+=stroke(front,'#538b80',.85);
 }
 const frontAxis=[p(xMin,.45,0),p(xMax,.45,0),p(xMax,1.69,0)].map(vec).join(' L');
 const axisLabels=[-3,0,3].map(x=>{const [u,v]=p(x,.45,0);return '<path d="M'+u+' '+v+'v4" stroke="#77937f"/><text text-anchor="middle" x="'+u+'" y="'+(v+17)+'">'+String(x).replace('-','−')+'</text>'}).join('');
 const peak=p(0,selected,norm(0,selected));return '<svg class="surface" viewBox="0 0 540 275" role="img" aria-label="标准差从 0.45 到 1.69 的正态密度曲线族，橙色曲线表示选中截面"><defs>'+gradients+'</defs><path d="M'+frontAxis+'" fill="none" stroke="#94a9a4" stroke-width=".8"/>'+mesh+stroke(selected,'#a64118',2.55)+'<circle cx="'+peak[0]+'" cy="'+peak[1]+'" r="4.5" fill="#b65329" stroke="#fff8e8" stroke-width="2"/><g fill="#476251" font-family="Georgia,serif" font-size="13">'+axisLabels+'<text x="384" y="245" font-style="italic">x</text><text x="500" y="147" font-style="italic">σ</text></g></svg>';
}
export function miniChart(i){
 const line=(d,c='#26735d',fill='none')=>'<path d="'+d+'" fill="'+fill+'" stroke="'+c+'" stroke-width="1.6"/>';
 let s='';
 if(i===0){for(let j=0;j<13;j++){let h=39*Math.exp(-((j-6)**2)/10);s+='<rect x="'+(11+j*7)+'" y="'+(54-h)+'" width="4.5" height="'+h+'" fill="#91b7a0"/>'}s+=line('M5 54C30 54 30 12 53 12S79 54 103 54')}
 if(i===1){s+=line('M4 53C21 52 23 43 28 25Q35 0 49 19C66 44 79 50 103 52');s+=line('M67 46Q82 51 103 52L103 54H67Z','#be7045','#ddab86');s+=line('M68 38v17','#ae572f')}
 if(i===2){s+=line('M56 4v52','#ba6537');for(let j=0;j<8;j++){let x=15+12*Math.sin(j*2);s+=line('M'+x+' '+(9+j*6)+'h'+(49+15*Math.cos(j*1.4)));s+='<circle fill="#296c56" cx="'+(x+26)+'" cy="'+(9+j*6)+'" r="2.2"/>'}}
 if(i===3){s+=line('M3 54C19 54 21 13 39 13S59 54 79 54');s+=line('M28 54C49 54 50 15 70 15S92 54 105 54','#b65b37');s+=line('M54 7v47','#a3ad9e')}
 return '<svg class="mini-chart" viewBox="0 0 110 63" aria-hidden="true"><path d="M3 55h101" stroke="#b5beaf"/>'+s+'</svg>'
}

