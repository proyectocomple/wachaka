import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {performance} from 'node:perf_hooks';
const source=fs.readFileSync(new URL('../immersion.js',import.meta.url),'utf8');
let reduce=false;const all=[],anims=[];
function node(name,attrs={}){
 const n={localName:name,attrs:{...attrs},children:[],classes:new Set(),style:{transform:'',setProperty(k,v){this[k]=v}},isConnected:true,innerHTML:'',
  getAttribute(k){return this.attrs[k]??null},setAttribute(k,v){this.attrs[k]=v},
  classList:{add(...a){a.forEach(k=>n.classes.add(k))},remove(...a){a.forEach(k=>n.classes.delete(k))},contains(k){return n.classes.has(k)}},
  appendChild(c){this.children.push(c);return c;},remove(){this.removed=true;this.isConnected=false;},
  animate(frames,options){const a={frames,options,node:this,cancelled:false,cancel(){this.cancelled=true}};anims.push(a);return a;}
 };all.push(n);return n;
}
const sv=node('svg',{viewBox:'0 0 810 540'}),clip=node('g'),group=node('g'),tk=node('g'),face=node('svg'),pu=node('g');
let city=false;
clip.querySelectorAll=()=>[];clip.insertAdjacentHTML=(_,html)=>{assert.match(html,/imm-city/);city=true;};
group.insertAdjacentHTML=(_,html)=>{group.previousElementSibling=node('g');group.previousElementSibling.innerHTML=html;};
tk.querySelector=s=>s==='.puppet'?pu:face;tk.style.transform='translate(45px,78px)';face.appendChild(node('ellipse',{cx:'0',cy:'-12',rx:'11.4',fill:'#D4AC88'}));
sv.querySelector=s=>s==='#imm-city'?city?clip:null:s==='#tk'?group:s==='g[clip-path="url(#bIn)"]'?clip:null;
const document={querySelector:s=>s==='#sv'?sv:s==='#tk0'?tk:null,createElementNS:(ns,tag)=>node(tag)};
const window={matchMedia:()=>({matches:reduce})};
vm.runInNewContext(source,{window,document,performance,setTimeout,clearTimeout,getComputedStyle:()=>({transform:'matrix(1, 0, 0, 1, 45, 78)'})});
const I=window.WachakaImmersion;
for(const portrait of [false,true]){
 const b=portrait?{w:540,h:810}:{w:810,h:540};assert.doesNotMatch(I.cityArt(portrait),/imm-walker|imm-leg|imm-walk-bob/);assert.match(I.cityArt(portrait),/imm-pigeon/);
 for(const k of ['bot','podcast','kio']){
  const to=I.sceneTarget(k,portrait);assert(to.x>=90&&to.x<=b.w-90&&to.y>=90&&to.y<=b.h-90);
  const frames=I.travelFrames({x:45,y:78},to,k);assert.equal(frames.length,9);assert.equal(frames[0].transform,frames.at(-1).transform);assert(frames.every(f=>!(/NaN|undefined/.test(f.transform))));
  const art=I.sceneArt(k,portrait,to);assert(!/NaN|undefined/.test(art));if(k!=='podcast'){assert.match(art,/imm-door/);assert.equal(to.x,to.doorX+20);assert.equal(to.y,to.doorY+56);const walk=I.shopFrames({x:45,y:78},to);assert.equal(walk[4].opacity,0);assert.equal(walk[5].opacity,0);assert.equal(walk.at(-1).transform,walk[0].transform);}if(k==='podcast')assert.match(art,/imm-mic-wave/);
 }
}
assert.equal(I.sceneTarget('rey',true),null);assert.equal(I.travelFrames(null,{x:1,y:1},'bot').length,0);
assert.equal(I.decorate(),true);assert.equal(I.decorate(),true);
assert.equal(I.visit('rey',0),false);assert.equal(I.visit('kio',9),false);
assert(I.visit('kio',0));assert.equal(tk.style.transform,'translate(45px,78px)');assert(tk.classes.has('imm-travelling'));assert.equal(anims.filter(a=>a.node===tk).length,0);assert(tk.classes.has('imm-shop-visit'));assert.equal(anims.filter(a=>a.node.attrs.class==='imm-visitor').length,1);
assert(I.gift(0,'<svg viewBox="0 0 28 28"><circle r="4"/></svg>'));await new Promise(r=>setTimeout(r,1100));
assert(all.some(n=>n.attrs.class==='imm-loot'));assert(all.some(n=>n.attrs.class==='imm-expression'));
assert(I.react(0,'frustration'));I.clear();assert(!tk.classes.has('imm-travelling'));assert(!tk.classes.has('imm-shop-visit'));assert.equal(tk.style.transform,'translate(45px,78px)');assert(anims.every(a=>a.cancelled));assert(all.filter(n=>['imm-expression','imm-loot','imm-marks'].includes(n.attrs.class)).every(n=>n.removed));
reduce=true;const count=anims.length;assert(I.visit('bot',0));assert.equal(anims.length,count);I.clear();
console.log('PASS: barrio vivo, dos geometrías, viaje y regreso sin estado, ítem entregado, expresiones, limpieza y movimiento reducido.');
