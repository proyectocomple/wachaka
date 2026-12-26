import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const file=new URL('../immersion-random.js',import.meta.url);
const source=fs.readFileSync(file,'utf8');
let now=0,seq=0,tasks=new Map,attrs={},observed;
const events={},winEvents={},motionEvents={},game={hidden:false},motion={matches:false,addEventListener:(k,f)=>motionEvents[k]=f};
let clip=makeClip(),portrait=false;
function makeClip(){return {isConnected:true,children:[],appendChild(el){this.children.push(el);el.parent=this;},};}
const board={getAttribute:()=>portrait?'0 0 540 810':'0 0 810 540',querySelector:()=>clip};
const doc={readyState:'complete',hidden:false,getElementById:id=>id==='game'?game:board,addEventListener:(k,f)=>events[k]=f,createElementNS(){return {style:{setProperty(){}},setAttribute(k,v){this[k]=v;},remove(){this.parent.children=this.parent.children.filter(x=>x!==this);},innerHTML:''}}};
const window={matchMedia:()=>motion,MutationObserver:class{},addEventListener:(k,f)=>winEvents[k]=f};
const sandbox={window,document:doc,Math:Object.assign(Object.create(Math),{random:()=>.25}),MutationObserver:class{constructor(f){observed=f}observe(){}},setTimeout(f,d){tasks.set(++seq,{f,when:now+d});return seq;},clearTimeout(id){tasks.delete(id);}};
vm.runInNewContext(source,sandbox);const A=window.WachakaAmbient;
function tick(){let [id,t]=[...tasks].sort((a,b)=>a[1].when-b[1].when)[0];tasks.delete(id);now=t.when;t.f();}
assert.equal(tasks.size,1);
const seen=[];for(let i=0;i<14;i++){tick();assert.equal(clip.children.length,1);assert.equal(tasks.size,1);let k=clip.children[0].class.split(' ').pop().slice(3);seen.push(k);assert(clip.children[0].innerHTML.length>100);tick();assert.equal(clip.children.length,0);assert.equal(tasks.size,1);}
assert.equal(new Set(seen.slice(0,7)).size,7);assert.equal(new Set(seen.slice(7)).size,7);assert.notEqual(seen[6],seen[7]);
tick();doc.hidden=true;events.visibilitychange();assert.equal(clip.children.length,0);assert.equal(tasks.size,0);
doc.hidden=false;events.visibilitychange();assert.equal(tasks.size,1);tick();assert.equal(clip.children.length,1);
const prior=clip;prior.isConnected=false;clip=makeClip();portrait=true;observed();assert.equal(prior.children.length,0);assert.equal(tasks.size,1);tick();assert.equal(clip.children.length,1);
motion.matches=true;motionEvents.change();assert.equal(clip.children.length,0);assert.equal(tasks.size,0);
motion.matches=false;motionEvents.change();assert.equal(tasks.size,1);game.hidden=true;observed();assert.equal(tasks.size,0);game.hidden=false;observed();assert.equal(tasks.size,1);winEvents.pagehide();assert.equal(tasks.size,0);
for(const k of A.kinds){for(const p of [false,true]){const markup=A.art(k,p);assert(markup.length>90);assert.equal((markup.match(/<g(?:\s|>)/g)||[]).length,(markup.match(/<\/g>/g)||[]).length);assert(!/id=|<script|onclick|NaN|undefined/.test(markup));}}
console.log('PASS: 7 escenas, dos orientaciones, rotación sin repeticiones, temporizador único, reconstrucción, pestaña/lobby oculto, movimiento reducido y pagehide.');
