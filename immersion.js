/* Wachaka · barrio vivo. Animación visual, sin modificar G, MAP, turnos ni acciones.
   El host/diario sólo entregan player + tipo; cada navegador adapta la escena a su tablero. */
(()=>{
 'use strict';
 const NS='http://www.w3.org/2000/svg',TAU=Math.PI*2,travelMS=1540,shopMS=2520;
 const sceneKinds=new Set(['bot','podcast','kio']);
 const moods=new Set(['surprise','pride','frustration']);
 const $=(s,r=document)=>r.querySelector(s);
 const board=()=>$('#sv'),token=i=>Number.isInteger(i)&&i>=0&&i<8?$('#tk'+i):null;
 const motionAllowed=()=>!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const svgNode=(tag,attrs={})=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
 const round=n=>Math.round(n*10)/10;
 const px=n=>round(n)+'px';
 const transform=(x,y,scale=1,sy=scale)=>'translate('+px(x)+','+px(y)+') scale('+scale+','+sy+')';
 const mix=(a,b,t)=>a+(b-a)*t;
 let active=null;const reactions=new Map(),gifts=new Set();
 function targets(portrait){
  // Coincide con lowPolyScene: x/y están en el viewBox completo, no CSS px de pantalla.
  return portrait?{
   kio:{x:254,y:508,doorX:234,doorY:452,winX:132,winY:452,counterX:175,counterY:490},
   pod:{x:350,y:508},bot:{x:398,y:685,doorX:378,doorY:629}
  }:{
   kio:{x:248,y:422,doorX:228,doorY:366,winX:126,winY:366,counterX:168,counterY:408},
   pod:{x:394,y:426},bot:{x:663,y:422,doorX:643,doorY:366}
  };
 }
 const portrait=(root)=>{const v=(root?.getAttribute('viewBox')||'0 0 810 540').trim().split(/\s+/).map(Number);return v[3]>v[2];};
 const sceneTarget=(kind,p)=>targets(p)[kind==='podcast'?'pod':kind]||null;
 function point(el,visual=false){
  if(!el)return null;
  const raw=el.style?.transform||'';
  const m=raw.match(/translate\(\s*(-?[\d.]+)px\s*,\s*(-?[\d.]+)px\s*\)/);
  if(!m)return null;
  if(visual){try{
   const computed=getComputedStyle(el).transform||'';
   const mat=computed.match(/^matrix\(([^)]+)\)$/);
   if(mat){const values=mat[1].split(',').map(Number);if(values.length===6&&values.every(Number.isFinite))return {x:values[4],y:values[5],size:Math.abs(values[0])||1};}
  }catch{}}
  return {x:+m[1],y:+m[2],size:1};
 }
 function travelFrames(from,to,kind){
  if(!from||!to||![from.x,from.y,to.x,to.y].every(Number.isFinite))return [];
  const x=from.x,y=from.y,dx=to.x-x,dy=to.y-y,s=kind==='podcast'?.67:.73;
  // Dos pasos suaves de muñeco; todos los keyframes son sobre la transformación visual.
  return [
   {transform:transform(x,y),offset:0},
   {transform:transform(x+dx*.32,y+dy*.32-15,.88),offset:.14},
   {transform:transform(x+dx*.66,y+dy*.66-14,.78),offset:.25},
   {transform:transform(to.x,to.y,s),offset:.38},
   {transform:transform(to.x,to.y-2,s,kind==='podcast'?s*.93:s),offset:.46},
   {transform:transform(to.x,to.y,s,kind==='podcast'?s*.93:s),offset:.65},
   {transform:transform(mix(to.x,x,.38),mix(to.y,y,.38)-14,.82),offset:.8},
   {transform:transform(mix(to.x,x,.76),mix(to.y,y,.76)-10,.94),offset:.91},
   {transform:transform(x,y),offset:1}
  ];
 }
 // El visitante pasa por el umbral real del dibujo y desaparece DENTRO.
 // La ficha lógica queda en su casilla. La copia visual independiente evita
 // competir con la transición CSS que mueve las fichas durante el dado.
 function shopFrames(from,to){
  if(!from||!to||![from.x,from.y,to.x,to.y].every(Number.isFinite))return [];
  const x=from.x,y=from.y,doorX=to.x,doorY=to.y,dx=doorX-x,dy=doorY-y;
  const key=(a,b,scale,opacity,offset)=>({transform:transform(a,b,scale),opacity,offset});
  return [
   key(x,y,1,1,0),key(x+dx*.24,y+dy*.24-11,.84,1,.10),
   key(x+dx*.57,y+dy*.57-12,.68,1,.22),
   key(doorX,doorY+6,.53,1,.36),key(doorX,doorY-8,.37,0,.47),
   key(doorX,doorY-8,.37,0,.63),key(doorX,doorY+4,.51,1,.72),
   key(mix(doorX,x,.47),mix(doorY,y,.47)-12,.76,1,.85),
   key(x,y,1,1,1)
  ];
 }
 function doorway(to,kind){
  const {doorX:x,doorY:y}=to,door=kind==='bot'?'#3B3532':'#805D45';
  return `<g class="imm-doorway" transform="translate(${x} ${y})"><rect width="40" height="56" rx="1" fill="#393431" stroke="#302B2B" stroke-width="1.5"/>
   <path d="M4 4H36V52H4Z" fill="#8E7657"/><path d="M7 7H32V41H7Z" fill="#53483C"/>
   <path d="M7 21H32M7 35H32" stroke="#BA9B72" stroke-width="2"/>
   <g fill="#B79764"><rect x="9" y="11" width="5" height="9" rx="1"/><rect x="17" y="13" width="6" height="7" rx="1"/></g><g fill="#759083"><rect x="25" y="10" width="5" height="10" rx="1"/><rect x="10" y="26" width="5" height="8" rx="1"/><rect x="20" y="24" width="7" height="10" rx="1"/></g>
   <path class="imm-threshold" d="M3 54H37L52 65H-10Z" fill="#E1C39A" opacity=".3"/>
   <g class="imm-door"><rect width="40" height="56" rx="1" fill="${door}" stroke="#302B2B" stroke-width="1.5"/><path d="M6 6H34V28H6Z" fill="#82918C" stroke="#302B2B" stroke-width="1.2"/><path d="M20 6V28M6 17H34" stroke="#55534B" stroke-width="2"/><path d="M7 35H32V49H7Z" fill="none" stroke="#302B2B" stroke-width="1" opacity=".45"/><circle cx="32" cy="34" r="2" fill="#C7A05D"/></g>
   <path d="M-1 56V-1H41V56" fill="none" stroke="#302B2B" stroke-width="2" stroke-linejoin="round"/></g>`;
 }
 const stroller=(x,y,d,shirt,hair,speed,delay,flip=1)=>`<g transform="translate(${x} ${y})"><g class="imm-walker" style="--walk:${d}px;--walk-time:${speed}s;--walk-delay:${delay}s"><g transform="scale(${flip} 1)"><ellipse cx="0" cy="1" rx="7" ry="2.1" fill="#302929" opacity=".15"/><g class="imm-walk-bob"><path d="M-5-9Q-6-14-1-15H1Q6-14 5-9L4-4H-4Z" fill="${shirt}" stroke="#45362f" stroke-width=".8"/><circle cx="0" cy="-18" r="5" fill="#CDA88D"/><path d="M-5-18Q-6-24 0-24Q6-24 5-19L1-21L-3-19Z" fill="${hair}"/><path class="imm-leg-a" d="M-2-4L-2-.4" stroke="#514840" stroke-width="2.6" stroke-linecap="round"/><path class="imm-leg-b" d="M2-4L2-.4" stroke="#514840" stroke-width="2.6" stroke-linecap="round"/><circle cx="2" cy="-17.7" r=".65" fill="#503d35"/></g></g></g></g>`;
 const pigeon=(x,y,delay)=>`<g transform="translate(${x} ${y})"><g class="imm-pigeon" style="--bird-delay:${delay}s"><ellipse cy="1" rx="6" ry="1.7" opacity=".14" fill="#302929"/><ellipse cx="-1.4" cy="-2.9" rx="5.6" ry="3.2" fill="#78858A"/><path d="M-4-4L-9-3L-6-1Z" fill="#65747D"/><g class="imm-peck"><circle cx="3.6" cy="-5.8" r="2.8" fill="#879899"/><path d="M6-6l2.7.7L6-4.9Z" fill="#B59C6B"/><circle cx="4.3" cy="-6.2" r=".5" fill="#382e28"/></g><path d="M-1 .2v1.3M2 .2v1.3" stroke="#886853" stroke-width=".8"/></g></g>`;
 function cityArt(p){
  const y=p?365:315,start=p?101:102,end=p?437:708,width=end-start;
  const walkers=stroller(start-14,y,width+28,'#B6705B','#4D382C',26,-6,1)+stroller(end+14,y+15,-width-28,'#729287','#51433A',31,-13,-1);
  const birds=(p?pigeon(205,552,-.4)+pigeon(226,560,-1.6):pigeon(302,438,-.4)+pigeon(323,441,-1.6));
  return `<g id="imm-city" aria-hidden="true">${walkers}${birds}</g>`;
 }
 function decorate(){
  const sv=board();if(!sv)return false;
  if(active&&!active.el.isConnected)clear();
  if($('#imm-city',sv))return true;
  const clip=sv.querySelector('g[clip-path="url(#bIn)"]');
  if(!clip)return false;
  try{clip.insertAdjacentHTML('beforeend',cityArt(portrait(sv)));const windows=clip.querySelectorAll('.sc-win');windows.forEach((w,i)=>{if(i%13===5){w.classList.add('imm-window');w.style.setProperty('--imm-window-delay',-(i%19)*.6+'s');}});return true;}catch{return false;}
 }
 function sceneArt(kind,p,to){
  const shadow=`<ellipse cx="${to.x}" cy="${to.y+4}" rx="22" ry="5" fill="#49382C" opacity=".13"/>`;
  if(kind==='bot'){
   const x=to.doorX,y=to.doorY;
   return `<g class="imm-scene-bot">${shadow}${doorway(to,kind)}<g class="imm-hang" transform="translate(${x-38} ${y+6})"><rect width="36" height="13" rx="2" fill="#E4C897" stroke="#624E37" stroke-width="1"/><text x="18" y="9.4" text-anchor="middle" font-family="var(--d),sans-serif" font-size="7.5" font-weight="800" fill="#554434">ABIERTO</text></g></g>`;
  }
  if(kind==='podcast'){
   const x=to.x,y=to.y;
   return `<g class="imm-scene-pod">${shadow}<g transform="translate(${x-7} ${y-21})" stroke="#634B36" stroke-width="2"><path d="M-8 5L-11 20M8 5L11 20" stroke-linecap="round"/><path d="M-13 0Q0-5 13 0L12 7Q0 10-12 7Z" fill="#AB8A64"/><path d="M-11 3Q0 0 11 3" stroke="#CFB48A" stroke-width=".9" fill="none"/></g><g transform="translate(${x+29} ${y-4})"><ellipse cx="0" cy="2" rx="12" ry="3.2" fill="#4E4036" opacity=".73"/><path d="M0 0V-52L-14-61" stroke="#4A3E39" stroke-width="3.3" fill="none" stroke-linecap="round"/><g transform="translate(-16 -61) rotate(-40)"><rect x="-4" y="-9" width="8" height="18" rx="4" fill="#687B7E" stroke="#3E3935" stroke-width="1.5"/><path d="M-2-5H2M-2-2H2M-2 1H2" fill="none" stroke="#C9C3B0" stroke-width=".8"/></g><g class="imm-mic-wave" fill="none" stroke="#C49867" stroke-width="2" stroke-linecap="round"><path d="M0-64q5 4 0 8M5-67q8 6 0 13"/></g></g><g transform="translate(${x+15} ${y-88})"><rect width="42" height="15" rx="4" fill="#AE6555" stroke="#6B443D" stroke-width="1"/><circle cx="6" cy="7.5" r="2" fill="#F5D9B2"/><text x="24" y="10.5" font-family="var(--d),sans-serif" font-size="8" text-anchor="middle" font-weight="900" fill="#F5D9B2">EN VIVO</text></g></g>`;
  }
  const x=to.winX,y=to.winY,cx=to.counterX,cy=to.counterY;
  return `<g class="imm-scene-kio">${shadow}${doorway(to,kind)}<g transform="translate(${x} ${y})"><rect class="imm-shutter" width="86" height="44" rx="1" fill="#BC9C70" stroke="#735339" stroke-width="1.2" stroke-dasharray="2 1"/><path d="M0 0H86" stroke="#735339" stroke-width="3"/></g><g class="imm-hang" transform="translate(${x+8} ${y-3})"><path d="M6-3L12-9L18-3" stroke="#59483A" stroke-width="1.4" fill="none"/><rect width="48" height="15" rx="3" fill="#E5CE9B" stroke="#715740" stroke-width="1.2"/><text x="24" y="10.7" font-family="var(--d),sans-serif" font-size="8.4" font-weight="800" text-anchor="middle" fill="#5E4935">ABIERTO</text></g><path d="M${cx-26} ${cy+2}l52 0 6-5-52 0z" fill="#C5A278" stroke="#735339" stroke-width="1"/><g transform="translate(${cx+19} ${cy-13})"><path d="M-7 10V-7H6V10Z" rx="2" fill="#D9C6A2" stroke="#705941" stroke-width="1.2"/><path d="M-4-2H3M-4 2H2" stroke="#A38D6D" stroke-width="1"/></g></g>`;
 }
 function disposeTravel(){
  const r=active;active=null;if(!r)return;
  clearTimeout(r.end);clearTimeout(r.arrive);
  for(const t of r.timers)clearTimeout(t);
  r.timers.clear();
  try{r.animation?.cancel();}catch{}
  r.el.classList.remove('imm-travelling','imm-shop-visit');r.layer?.remove();
 }
 function disposeGift(g){clearTimeout(g.timer);try{g.animation?.cancel();}catch{}g.node?.remove();gifts.delete(g);}
 function disposeReaction(i){
  const r=reactions.get(i);if(!r)return;reactions.delete(i);clearTimeout(r.timer);try{r.animation?.cancel();}catch{}r.face?.remove();r.marks?.remove();
 }
 function clear(){
  disposeTravel();for(const g of [...gifts])disposeGift(g);
  for(const i of [...reactions.keys()])disposeReaction(i);
 }
 function visit(kind,i){
  if(!sceneKinds.has(kind))return false;
  const sv=board(),el=token(i),from=point(el);if(!sv||!el||!from)return false;
  decorate();disposeTravel();const to=sceneTarget(kind,portrait(sv));if(!to)return false;
  const tk=sv.querySelector('#tk');if(!tk)return false;
  tk.insertAdjacentHTML('beforebegin',`<g class="imm-scene" aria-hidden="true">${sceneArt(kind,portrait(sv),to)}</g>`);
  const layer=tk.previousElementSibling,shop=kind!=='podcast',r={kind,i,el,layer,to,from,t0:performance.now(),timers:new Set(),animation:null,arrive:null,end:null,moving:motionAllowed()&&typeof el.animate==='function',shop};
  active=r;el.classList.add('imm-travelling');
  if(r.moving)try{
   if(shop){
    const visitor=svgNode('g',{class:'imm-visitor','aria-hidden':'true'});
    visitor.innerHTML='<ellipse cy="0" rx="17" ry="4.5" fill="#231D22" opacity=".24"/><g class="imm-visit-body">'+(el.querySelector('.puppet')?.innerHTML||'')+'</g>';
    layer.appendChild(visitor);el.classList.add('imm-shop-visit');
    visitor.style.setProperty('--fx',to.x<from.x?-1:1);
    r.visitor=visitor;
    r.animation=visitor.animate(shopFrames(from,to),{duration:shopMS,easing:'linear',fill:'both'});
   }else r.animation=el.animate(travelFrames(from,to,kind),{duration:travelMS,easing:'linear',fill:'none'});
  }catch{r.moving=false;el.classList.remove('imm-shop-visit');r.visitor?.remove();}
  const duration=r.moving?(shop?shopMS:travelMS):1050;
  if(!shop)r.arrive=setTimeout(()=>{if(active===r&&el.isConnected)react(i,'pride',650);},r.moving?610:20);
  r.end=setTimeout(()=>{if(active===r){disposeTravel();if(shop&&el.isConnected)react(i,'pride',520);}},duration+25);
  return true;
 }
 function faceColor(svg){
  const face=[...svg.children].find(e=>e.localName==='ellipse'&&e.getAttribute('cx')==='0'&&e.getAttribute('cy')==='-12'&&e.getAttribute('rx')==='11.4');
  if(!face)return null;
  const hex=face.getAttribute('fill')||'#CCA88D',m=hex.match(/^#([0-9a-f]{6})$/i);
  if(!m)return '#3A2924';const rgb=[0,2,4].map(i=>parseInt(m[1].slice(i,i+2),16));return .299*rgb[0]+.587*rgb[1]+.114*rgb[2]<102?'#F2DABB':'#492E26';
 }
 function expression(mood,color){
  if(mood==='surprise')return `<ellipse cx="0" cy="-6.1" rx="1.35" ry="1.65" fill="${color}"/>`;
  return `<path d="${mood==='pride'?'M-2.8-7.15Q0-4.35 2.8-7.15':'M-2.6-5.3Q0-7.8 2.6-5.3'}" fill="none" stroke="${color}" stroke-width="1.05" stroke-linecap="round"/>`;
 }
 function marksArt(mood){
  if(mood==='surprise')return '<g class="imm-mark-a" fill="none" stroke="#C5895A" stroke-width="2.8" stroke-linecap="round"><path d="M-31-22l-6-7M32-21l6-7M0-37v-8"/></g><circle cy="-33" r="1.5" fill="#C5895A"/>';
  if(mood==='frustration')return '<g class="imm-mark-a" fill="none" stroke="#A76560" stroke-width="2.4" stroke-linecap="round"><path d="M-31-16l-5-5 5-5M35-17l5-6-5-5M-4-37h8"/></g>';
  return Array.from({length:6},(_,j)=>{const a=j/6*TAU,x=Math.cos(a)*31,y=-18+Math.sin(a)*24;return `<g transform="translate(${round(x)} ${round(y)})"><path class="imm-celebrate" style="--imm-angle:${j*61}deg;--imm-spark-delay:${j*15}ms" d="M-2-4L2-4L2 4L-2 4Z" fill="${['#D5A657','#9EB28A','#B57465'][j%3]}"/></g>`;}).join('');
 }
 function react(i,mood,ms=1050){
  if(!moods.has(mood))return false;
  const sv=board(),el=token(i),at=point(el,true);if(!sv||!el||!at)return false;
  disposeReaction(i);const faceSvg=el.querySelector('.fl2 svg.av'),color=faceSvg&&!faceSvg.classList.contains('pigav')?faceColor(faceSvg):null;
  let face=null;
  if(color){face=svgNode('g',{class:'imm-expression','aria-hidden':'true'});face.innerHTML=expression(mood,color);faceSvg.appendChild(face);}
  const vb=(sv.getAttribute('viewBox')||'0 0 810 540').trim().split(/\s+/).map(Number),size=at.size||1,mx=Math.max(38,Math.min(vb[2]-38,at.x)),my=Math.max(48,Math.min(vb[3]-12,at.y-65*size));
  const marks=svgNode('g',{class:'imm-marks','aria-hidden':'true',transform:`translate(${mx} ${my}) scale(${size})`});
  marks.innerHTML=marksArt(mood);sv.appendChild(marks);
  const pu=el.querySelector('.puppet');let animation=null;
  if(motionAllowed()&&pu&&typeof pu.animate==='function'){
   const k=mood==='frustration'?[{transform:'scale(1,1)'},{transform:'scale(1.055,.89) rotate(-3deg)',offset:.35},{transform:'scale(1,1)'}]:[{transform:'scale(1,1)'},{transform:`translateY(${mood==='pride'?-8:-5}px) scale(.96,1.05)`,offset:.4},{transform:'scale(1,1)'}];
   try{animation=pu.animate(k,{duration:420,easing:'ease-out',fill:'none'});}catch{}
  }
  const r={face,marks,animation,timer:null};reactions.set(i,r);
  r.timer=setTimeout(()=>{if(reactions.get(i)===r)disposeReaction(i);},Math.max(300,Math.min(1600,Number(ms)||1050)));
  return true;
 }
 function gift(i,itemSvg){
  // itemSvg se recrea con ITEMS[key].svg(28) local; nunca se recibe SVG de las acciones.
  if(typeof itemSvg!=='string'||itemSvg.length>16000||!/^\s*<svg\b/i.test(itemSvg))return false;
  const sv=board(),el=token(i);if(!sv||!el)return false;
  const r=active?.kind==='kio'&&active.i===i?active:null;
  const g={node:null,timer:null,animation:null};gifts.add(g);
  const show=()=>{
   if(!el.isConnected||!gifts.has(g)){disposeGift(g);return;}
   const moving=motionAllowed(),pt=point(el,true)||point(el),to=r&&r.moving&&active===r?r.to:pt;if(!to){disposeGift(g);return;}
   const end={x:to.x+13,y:to.y-(r&&r.moving?59:84)},from=r&&r.moving?{x:r.to.counterX,y:r.to.counterY-20}:{x:end.x-33,y:end.y+8};
   const n=svgNode('g',{class:'imm-loot','aria-hidden':'true',transform:`translate(${end.x} ${end.y})`});
   n.innerHTML=`<g transform="translate(-14 -14)">${itemSvg}</g>`;sv.appendChild(n);g.node=n;
   if(moving&&typeof n.animate==='function')try{g.animation=n.animate([
    {transform:transform(from.x,from.y,.64),opacity:0},{transform:transform(from.x,from.y,.85),opacity:1,offset:.12},
    {transform:transform(mix(from.x,end.x,.52),mix(from.y,end.y,.52)-22,1.12),opacity:1,offset:.55},
    {transform:transform(end.x,end.y,.93),opacity:1,offset:.85},{transform:transform(end.x,end.y,.72),opacity:0}
   ],{duration:410,easing:'ease-out',fill:'none'});}catch{}
   g.timer=setTimeout(()=>{disposeGift(g);if(el.isConnected)react(i,'pride',820);},moving?420:700);
  };
  const delay=r&&r.moving?Math.max(0,Math.round(580-(performance.now()-r.t0))):0;
  g.timer=setTimeout(show,delay);
  return true;
 }
 window.WachakaImmersion={decorate,visit,gift,react,clear,targets,sceneTarget,travelFrames,shopFrames,cityArt,sceneArt};
})();
