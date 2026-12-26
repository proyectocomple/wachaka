/* Wachaka · barrio vivo. Animación visual, sin modificar G, MAP, turnos ni acciones.
   El host/diario sólo entregan player + tipo; cada navegador adapta la escena a su tablero. */
(()=>{
 'use strict';
 const NS='http://www.w3.org/2000/svg',TAU=Math.PI*2,POD_ENTER=850,SHOP_ENTER=1100,POD_EXIT=650,SHOP_EXIT=850;
 const sceneKinds=new Set(['bot','podcast','kio']);
 const moods=new Set(['surprise','pride','frustration']);
 const $=(s,r=document)=>r.querySelector(s);
 const board=()=>$('#sv'),token=i=>Number.isInteger(i)&&i>=0&&i<8?$('#tk'+i):null;
 const motionAllowed=()=>!(window.WachakaMotion?.reduced()??window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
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
   pod:{x:350,y:508},bot:{x:398,y:685,doorX:378,doorY:629,winX:264,winY:629}
  }:{
   kio:{x:248,y:422,doorX:228,doorY:366,winX:126,winY:366,counterX:168,counterY:408},
   pod:{x:394,y:426},bot:{x:663,y:422,doorX:643,doorY:366,winX:529,winY:366}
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
 const enterMS=kind=>kind==='podcast'?POD_ENTER:SHOP_ENTER;
 const exitMS=kind=>kind==='podcast'?POD_EXIT:SHOP_EXIT;
 function travelFrames(from,to,kind){
  if(!from||!to||![from.x,from.y,to.x,to.y].every(Number.isFinite))return [];
  const x=from.x,y=from.y,dx=to.x-x,dy=to.y-y,s=kind==='podcast'?.67:.73;
  return [
   {transform:transform(x,y),opacity:1,offset:0},
   {transform:transform(x+dx*.25,y+dy*.25-15,.91),opacity:1,offset:.19},
   {transform:transform(x+dx*.57,y+dy*.57-17,.79),opacity:1,offset:.43},
   {transform:transform(to.x,to.y-8,s),opacity:1,offset:.78},
   {transform:transform(to.x,to.y,s,s*.93),opacity:1,offset:1}
  ];
 }
 // La ficha entra por la puerta y se queda. El regreso tiene SU propio evento.
 function shopFrames(from,to){
  if(!from||!to||![from.x,from.y,to.x,to.y].every(Number.isFinite))return [];
  const x=from.x,y=from.y,dx=to.x-x,dy=to.y-y;
  const key=(a,b,scale,opacity,offset)=>({transform:transform(a,b,scale),opacity,offset});
  return [
   key(x,y,1,1,0),key(x+dx*.24,y+dy*.24-11,.84,1,.23),
   key(x+dx*.57,y+dy*.57-12,.68,1,.46),
   key(to.x,to.y+6,.53,1,.77),key(to.x,to.y-8,.37,0,1)
  ];
 }
 function exitFrames(from,to,kind){const f=kind==='podcast'?travelFrames(from,to,kind):shopFrames(from,to);return f.slice().reverse().map(k=>({...k,offset:1-k.offset}));}
 function occupantArt(kind,to,avatar){
  const w=kind==='bot'?98:86,x=to.winX,y=to.winY,cx=x+w*.54,cy=y+44;
  // El personaje se alcanza a ver detrás de la vitrina, no sobre la casilla.
  const bottles=kind==='bot'?'<g stroke="#524B3E" stroke-width=".7" fill="#788C70"><path d="M8 40V27h2v-5h3v5h2v13z"/><path d="M21 40V29h2v-5h3v5h2v11z" fill="#B67C61"/><path d="M'+(w-17)+' 40V27h2v-5h3v5h2v13z" fill="#BEA06D"/></g>':'<g fill="#B98C5F" stroke="#6A5340" stroke-width=".7"><rect x="5" y="27" width="13" height="13" rx="1"/><rect x="'+(w-20)+'" y="23" width="14" height="17" rx="1" fill="#74918A"/></g>';
  return `<defs><clipPath id="imm-occupied-window"><rect x="${x+1}" y="${y+1}" width="${w-2}" height="42" rx="1"/></clipPath></defs><g class="imm-interior-occupant" clip-path="url(#imm-occupied-window)"><rect x="${x}" y="${y}" width="${w}" height="44" fill="#51483F" opacity=".72"/><g transform="translate(${cx} ${cy}) scale(.37)">${avatar}</g><g transform="translate(${x} ${y})">${bottles}<path d="M0 42H${w}" stroke="#C2A078" stroke-width="3"/></g><rect x="${x}" y="${y}" width="${w}" height="44" fill="#E3CEAE" opacity=".08"/></g>`;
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
 const pigeon=(x,y,delay)=>`<g transform="translate(${x} ${y})"><g class="imm-pigeon" style="--bird-delay:${delay}s"><ellipse cy="1" rx="6" ry="1.7" opacity=".14" fill="#302929"/><ellipse cx="-1.4" cy="-2.9" rx="5.6" ry="3.2" fill="#78858A"/><path d="M-4-4L-9-3L-6-1Z" fill="#65747D"/><g class="imm-peck"><circle cx="3.6" cy="-5.8" r="2.8" fill="#879899"/><path d="M6-6l2.7.7L6-4.9Z" fill="#B59C6B"/><circle cx="4.3" cy="-6.2" r=".5" fill="#382e28"/></g><path d="M-1 .2v1.3M2 .2v1.3" stroke="#886853" stroke-width=".8"/></g></g>`;
 function cityArt(p){
  const birds=(p?pigeon(205,552,-.4)+pigeon(226,560,-1.6):pigeon(302,438,-.4)+pigeon(323,441,-1.6));
  return `<g id="imm-city" aria-hidden="true">${birds}</g>`;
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
  if(kind==='bot')return `<g class="imm-scene-bot">${shadow}${doorway(to,kind)}</g>`;
  if(kind==='podcast'){
   const x=to.x,y=to.y;
   return `<g class="imm-scene-pod">${shadow}<g transform="translate(${x-7} ${y-21})" stroke="#634B36" stroke-width="2"><path d="M-8 5L-11 20M8 5L11 20" stroke-linecap="round"/><path d="M-13 0Q0-5 13 0L12 7Q0 10-12 7Z" fill="#AB8A64"/><path d="M-11 3Q0 0 11 3" stroke="#CFB48A" stroke-width=".9" fill="none"/></g><g transform="translate(${x+29} ${y-4})"><ellipse cx="0" cy="2" rx="12" ry="3.2" fill="#4E4036" opacity=".73"/><path d="M0 0V-52L-14-61" stroke="#4A3E39" stroke-width="3.3" fill="none" stroke-linecap="round"/><g transform="translate(-16 -61) rotate(-40)"><rect x="-4" y="-9" width="8" height="18" rx="4" fill="#687B7E" stroke="#3E3935" stroke-width="1.5"/><path d="M-2-5H2M-2-2H2M-2 1H2" fill="none" stroke="#C9C3B0" stroke-width=".8"/></g><g class="imm-mic-wave" fill="none" stroke="#C49867" stroke-width="2" stroke-linecap="round"><path d="M0-64q5 4 0 8M5-67q8 6 0 13"/></g></g><g transform="translate(${x+15} ${y-88})"><rect width="42" height="15" rx="4" fill="#AE6555" stroke="#6B443D" stroke-width="1"/><circle cx="6" cy="7.5" r="2" fill="#F5D9B2"/><text x="24" y="10.5" font-family="var(--d),sans-serif" font-size="8" text-anchor="middle" font-weight="900" fill="#F5D9B2">EN VIVO</text></g></g>`;
  }
  const x=to.winX,y=to.winY,cx=to.counterX,cy=to.counterY;
  return `<g class="imm-scene-kio">${shadow}${doorway(to,kind)}<g transform="translate(${x} ${y})"><rect class="imm-shutter" width="86" height="44" rx="1" fill="#BC9C70" stroke="#735339" stroke-width="1.2" stroke-dasharray="2 1"/><path d="M0 0H86" stroke="#735339" stroke-width="3"/></g><path d="M${cx-26} ${cy+2}l52 0 6-5-52 0z" fill="#C5A278" stroke="#735339" stroke-width="1"/><g transform="translate(${cx+19} ${cy-13})"><path d="M-7 10V-7H6V10Z" rx="2" fill="#D9C6A2" stroke="#705941" stroke-width="1.2"/><path d="M-4-2H3M-4 2H2" stroke="#A38D6D" stroke-width="1"/></g></g>`;
 }
 function disposeTravel(){
  const r=active;active=null;if(!r)return;
  clearTimeout(r.end);clearTimeout(r.arrive);
  for(const t of r.timers)clearTimeout(t);
  r.timers.clear();
  try{r.animation?.cancel();}catch{}
  r.el.classList.remove('imm-travelling','imm-shop-visit','imm-visit-hidden');r.layer?.remove();
 }
 function disposeGift(g){clearTimeout(g.timer);try{g.animation?.cancel();}catch{}g.node?.remove();gifts.delete(g);}
 function disposeReaction(i){
  const r=reactions.get(i);if(!r)return;reactions.delete(i);clearTimeout(r.timer);try{r.animation?.cancel();}catch{}r.face?.remove();r.marks?.remove();
 }
 function clear(){
  disposeTravel();for(const g of [...gifts])disposeGift(g);
  for(const i of [...reactions.keys()])disposeReaction(i);
 }
 function paintPhase(r,phase){r.phase=phase;r.layer.setAttribute('data-phase',phase);}
 function setVisitorFrame(r,frame){
  r.visitor.style.transform=frame.transform;r.visitor.style.opacity=String(frame.opacity??1);
 }
 function settle(r){
  if(active!==r)return;
  clearTimeout(r.arrive);r.arrive=null;
  const last=r.frames.at(-1);if(last)setVisitorFrame(r,last);
  try{r.animation?.cancel()}catch{}r.animation=null;
  paintPhase(r,'stay');
 }
 function visit(kind,i,instant=false){
  if(!sceneKinds.has(kind))return false;
  const sv=board(),el=token(i),from=point(el);if(!sv||!el||!from)return false;
  if(active?.kind===kind&&active.i===i&&active.el===el&&active.phase!=='leave')return true;
  decorate();disposeTravel();const to=sceneTarget(kind,portrait(sv));if(!to)return false;
  const tk=sv.querySelector('#tk');if(!tk)return false;
  const shop=kind!=='podcast',avatar=el.querySelector('.puppet')?.innerHTML||'';
  tk.insertAdjacentHTML('beforebegin',`<g class="imm-scene ${shop?'imm-shop-scene':'imm-podcast-scene'}" data-phase="enter" aria-hidden="true">${sceneArt(kind,portrait(sv),to)}${shop?occupantArt(kind,to,avatar):''}</g>`);
  const layer=tk.previousElementSibling,frames=shop?shopFrames(from,to):travelFrames(from,to,kind),moving=!instant&&motionAllowed();
  const visitor=svgNode('g',{class:'imm-visitor','aria-hidden':'true'});
  visitor.innerHTML='<ellipse cy="0" rx="17" ry="4.5" fill="#231D22" opacity=".24"/><g class="imm-visit-body">'+avatar+'</g>';
  layer.appendChild(visitor);visitor.style.setProperty('--fx',to.x<from.x?-1:1);
  const r={kind,i,el,layer,to,from,frames,visitor,t0:performance.now(),timers:new Set(),animation:null,arrive:null,end:null,moving,shop,phase:'enter'};
  active=r;el.classList.add('imm-travelling','imm-visit-hidden');if(shop)el.classList.add('imm-shop-visit');
  setVisitorFrame(r,frames[0]);
  if(moving&&typeof visitor.animate==='function'){
   try{r.animation=visitor.animate(frames,{duration:enterMS(kind),easing:'linear',fill:'both'});r.arrive=setTimeout(()=>settle(r),enterMS(kind)+10);}
   catch{settle(r);}
  }else settle(r);
  return true;
 }
 function ensure(kind,i){
  return active?.kind===kind&&active.i===i&&active.el?.isConnected?true:visit(kind,i,true);
 }
 function entryDelay(){return active?enterMS(active.kind)+25:0;}
 function leave(i){
  const r=active;if(!r||r.i!==i)return 0;
  const duration=exitMS(r.kind);
  if(r.phase==='leave')return duration;
  if(r.phase==='enter')settle(r);
  paintPhase(r,'leave');const frames=exitFrames(r.from,r.to,r.kind);
  r.visitor.style.setProperty('--fx',r.from.x<r.to.x?-1:1);
  setVisitorFrame(r,frames[0]);
  if(motionAllowed()&&typeof r.visitor.animate==='function'){
   try{r.animation=r.visitor.animate(frames,{duration,easing:'linear',fill:'both'});r.end=setTimeout(()=>{if(active===r)disposeTravel()},duration+12);}
   catch{disposeTravel()}
  }else disposeTravel();
  // Aunque un equipo use movimiento reducido, el anfitrión deja margen
  // para que los demás equipos reproduzcan la salida completa.
  return duration+25;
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
  const sv=board(),el=token(i),rVisit=active?.i===i&&active.phase==='stay'?active:null;
  const visual=rVisit?(rVisit.shop?rVisit.layer.querySelector?.('.imm-interior-occupant'):rVisit.visitor):el;
  const at=rVisit?(rVisit.shop?{x:rVisit.to.winX+(rVisit.kind==='bot'?49:43),y:rVisit.to.winY+44,size:.37}:{x:rVisit.to.x,y:rVisit.to.y,size:.67}):point(el,true);
  if(!sv||!el||!at)return false;
  disposeReaction(i);const faceSvg=visual?.querySelector?.('.fl2 svg.av'),color=faceSvg&&!faceSvg.classList.contains('pigav')?faceColor(faceSvg):null;
  let face=null;
  if(color){face=svgNode('g',{class:'imm-expression','aria-hidden':'true'});face.innerHTML=expression(mood,color);faceSvg.appendChild(face);}
  const vb=(sv.getAttribute('viewBox')||'0 0 810 540').trim().split(/\s+/).map(Number),size=at.size||1,mx=Math.max(38,Math.min(vb[2]-38,at.x)),my=Math.max(48,Math.min(vb[3]-12,at.y-65*size));
  const marks=svgNode('g',{class:'imm-marks','aria-hidden':'true',transform:`translate(${mx} ${my}) scale(${size})`});
  marks.innerHTML=marksArt(mood);sv.appendChild(marks);
  const pu=rVisit?visual?.querySelector?.('.imm-visit-body'):el.querySelector('.puppet');let animation=null;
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
   const moving=motionAllowed(),pt=point(el,true)||point(el),to=r&&active===r?{x:r.to.winX+44,y:r.to.winY+44}:pt;if(!to){disposeGift(g);return;}
   const end={x:to.x+13,y:to.y-(r&&active===r?35:84)},from=r&&active===r?{x:r.to.counterX,y:r.to.counterY-20}:{x:end.x-33,y:end.y+8};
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
 window.WachakaImmersion={decorate,visit,ensure,entryDelay,leave,gift,react,clear,targets,sceneTarget,travelFrames,shopFrames,exitFrames,cityArt,sceneArt};
})();
