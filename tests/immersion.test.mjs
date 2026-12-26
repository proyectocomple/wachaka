import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../immersion.js',import.meta.url),'utf8'),index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
let reduce=false,now=0,id=0;const all=[],anims=[],timers=new Map();
function node(name,attrs={}){
 const n={localName:name,attrs:{...attrs},children:[],classes:new Set(),style:{transform:'',setProperty(k,v){this[k]=v}},isConnected:true,innerHTML:'',
  getAttribute(k){return this.attrs[k]??null},setAttribute(k,v){this.attrs[k]=v},
  classList:{add(...a){a.forEach(k=>n.classes.add(k))},remove(...a){a.forEach(k=>n.classes.delete(k))},contains(k){return n.classes.has(k)}},
  appendChild(c){this.children.push(c);return c;},remove(){this.removed=true;this.isConnected=false;this.children.forEach(c=>c.remove());},
  animate(frames,options){const a={frames,options,node:this,cancelled:false,cancel(){this.cancelled=true}};anims.push(a);return a;}
 };all.push(n);return n;
}
const sv=node('svg',{viewBox:'0 0 810 540'}),clip=node('g'),group=node('g'),face=node('svg'),pu=node('g');
let tk=node('g'),city=false;
function setupToken(t){t.querySelector=s=>s==='.puppet'?pu:face;t.style.transform='translate(45px,78px)';}
setupToken(tk);face.classList.add('av');face.appendChild(node('ellipse',{cx:'0',cy:'-12',rx:'11.4',fill:'#D4AC88'}));
clip.querySelectorAll=()=>[];clip.insertAdjacentHTML=(_,html)=>{assert.match(html,/imm-city/);city=true;};
group.insertAdjacentHTML=(_,html)=>{group.previousElementSibling=node('g',{'data-phase':'enter'});group.previousElementSibling.innerHTML=html;};
sv.querySelector=s=>s==='#imm-city'?city?clip:null:s==='#tk'?group:s==='g[clip-path="url(#bIn)"]'?clip:null;
const document={querySelector:s=>s==='#sv'?sv:s==='#tk0'?tk:null,createElementNS:(ns,tag)=>node(tag)};
const window={matchMedia:()=>({matches:reduce})};
vm.runInNewContext(source,{window,document,performance:{now:()=>now},setTimeout(fn,ms){timers.set(++id,{fn,t:now+ms});return id},clearTimeout(i){timers.delete(i)},getComputedStyle:()=>({transform:'matrix(1, 0, 0, 1, 45, 78)'})});
const I=window.WachakaImmersion;
function advance(ms){const end=now+ms;while(true){const arr=[...timers.entries()].sort((a,b)=>a[1].t-b[1].t),next=arr[0];if(!next||next[1].t>end)break;now=next[1].t;timers.delete(next[0]);next[1].fn()}now=end;}
for(const portrait of [false,true]){
 const b=portrait?{w:540,h:810}:{w:810,h:540};assert.doesNotMatch(I.cityArt(portrait),/imm-walker|imm-leg|imm-walk-bob/);assert.match(I.cityArt(portrait),/imm-pigeon/);
 for(const k of ['bot','podcast','kio']){
  const to=I.sceneTarget(k,portrait);assert(to.x>=90&&to.x<=b.w-90&&to.y>=90&&to.y<=b.h-90);
  const f=k==='podcast'?I.travelFrames({x:45,y:78},to,k):I.shopFrames({x:45,y:78},to);
  assert.equal(f.length,5);assert.notEqual(f[0].transform,f.at(-1).transform);assert(f.every(k=>!(/NaN|undefined/.test(k.transform))));assert.equal(f.at(-1).opacity,k==='podcast'?1:0);
  const back=I.exitFrames({x:45,y:78},to,k);assert.equal(back[0].transform,f.at(-1).transform);assert.equal(back.at(-1).transform,f[0].transform);assert.equal(back.at(-1).opacity,1);
  const art=I.sceneArt(k,portrait,to);assert(!/NaN|undefined|ABIERTO/.test(art));if(k!=='podcast'){assert.match(art,/imm-door/);assert.equal(to.x,to.doorX+20);assert.equal(to.y,to.doorY+56);}else assert.match(art,/imm-mic-wave/);
 }
}
assert.equal(I.sceneTarget('rey',true),null);assert.equal(I.travelFrames(null,{x:1,y:1},'bot').length,0);
assert(I.decorate());assert(!I.visit('rey',0));assert(!I.visit('kio',9));
for(const kind of ['podcast','bot','kio']){
 assert(I.visit(kind,0));const layer=group.previousElementSibling,visitor=layer.children.find(n=>n.attrs.class==='imm-visitor');assert(visitor);assert(tk.classes.has('imm-visit-hidden'));assert.equal(tk.style.transform,'translate(45px,78px)');
 const count=anims.length;assert(I.ensure(kind,0));assert.equal(anims.length,count);
 advance(I.entryDelay());assert.equal(layer.attrs['data-phase'],'stay');assert.equal(visitor.style.opacity,kind==='podcast'?'1':'0');assert(tk.classes.has('imm-visit-hidden'));if(kind!=='podcast')assert.match(layer.innerHTML,/imm-interior-occupant/);
 advance(60000);assert(layer.isConnected);assert.equal(layer.attrs['data-phase'],'stay');assert(tk.classes.has('imm-visit-hidden'));
 if(kind==='kio'){assert(I.gift(0,'<svg viewBox="0 0 28 28"><circle r="4"/></svg>'));advance(1000);assert(all.some(n=>n.attrs.class==='imm-loot'));}
 const duration=I.leave(0);assert(duration>600);assert.equal(layer.attrs['data-phase'],'leave');assert(tk.classes.has('imm-visit-hidden'));advance(duration);assert(!layer.isConnected);assert(!tk.classes.has('imm-visit-hidden'));assert.equal(tk.style.transform,'translate(45px,78px)');
}
assert(I.visit('podcast',0));advance(1000);const prior=group.previousElementSibling;tk.isConnected=false;tk=node('g');setupToken(tk);I.decorate();assert(prior.removed);I.ensure('podcast',0);assert.equal(group.previousElementSibling.attrs['data-phase'],'stay');assert(tk.classes.has('imm-visit-hidden'));I.clear();assert(!tk.classes.has('imm-visit-hidden'));
reduce=true;const count=anims.length;assert(I.visit('bot',0));assert.equal(group.previousElementSibling.attrs['data-phase'],'stay');assert(tk.classes.has('imm-visit-hidden'));assert.equal(anims.length,count);assert(I.leave(0)>600);assert(!tk.classes.has('imm-visit-hidden'));I.clear();
assert(anims.every(a=>a.cancelled));
assert.match(index,/mpEmit\('immersion-leave',\{player:idx\}\);await sl\(delay\)/);
assert.match(index,/visit:G.visit\?\{kind:G.visit.kind,player:G.visit.player\}/);
assert.match(index,/case 'immersion-leave':/);
console.log('PASS: Podcast/Kiosko/Botillería permanecen 60 segundos sin regresar hasta recibir salida; regreso, modo reducido, restauración tras reconstruir tablero, estado público y sin tocar posición lógica.');
