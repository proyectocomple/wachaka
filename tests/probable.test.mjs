import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const src=fs.readFileSync(new URL('../probable.js',import.meta.url),'utf8');
const people=[{name:'Ana',_mpId:'ana'},{name:'Beto',_mpId:'beto'},{name:'Cata',_mpId:'cata'},{name:'Dani'}];
const win={},stub={addEventListener(){}};
vm.runInNewContext(src,{window:win,document:stub,clearTimeout,setTimeout});
const M=win.WachakaProbable;
const arr=x=>JSON.parse(JSON.stringify(x));
for(let n=1;n<=8;n++){
 const rr=M.makeRound(Array.from({length:n},(_,i)=>({name:'P'+i,_mpId:'p'+i})),0,'haga algo','r'+n);
 assert.equal(rr.phase,n===1?'result':'vote');
 const st=M.stage(rr);
 if(n>1){
  for(let i=0;i<n;i++){
   assert.equal(M.accept(rr,i,{type:'probable-vote',target:i},st),false);
   assert.equal(M.accept(rr,i,{type:'probable-vote',target:(i+1)%n},'other'),false);
   assert.equal(M.accept(rr,i,{type:'probable-vote',target:(i+1)%n},st),true);
   const d=M.publicState(rr);
   assert(!Object.hasOwn(d,'votes'));
   if(i<n-1){assert(!Object.hasOwn(d,'counts'));assert(!Object.hasOwn(d,'winner'));}
   assert.equal(M.accept(rr,i,{type:'probable-vote',target:(i+1)%n},st),false);
  }
  assert.equal(rr.phase,'result');
  assert.equal(M.tally(rr).winner,null);
 }else assert.equal(M.tally(rr).winner,null);
}
assert.throws(()=>M.makeRound([],0,'x','id'));
assert.throws(()=>M.makeRound(Array(9).fill({name:'x'}),0,'x','id'));
const r=M.makeRound(people,1,'haga algo','round-abc');
const st=M.stage(r);
assert.equal(M.accept(r,0,{type:'probable-vote',target:'1'},st),false);
assert.equal(M.accept(r,0,{type:'probable-vote',target:4},st),false);
for(const [i,target] of [[0,1],[1,0],[2,1],[3,1]])assert(M.accept(r,i,{type:'probable-vote',target},st));
assert.equal(M.tally(r).winner,1);
assert.deepEqual(arr(M.publicState(r).counts),[1,3,0,0]);assert(!Object.hasOwn(M.publicState(r),'votes'));

// Simulate the actual podcast entry point, authenticated host RPC dispatch,
// publication through mpEmit, and guest render/click with private DOM state.
const listeners=[],events=[],reports=[],awards=[],stat=[],sends=[];
const esc=t=>String(t??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
function page(guestId=null){
 let root=null,scene=null;
 const doc={addEventListener(k,fn){if(k==='click')listeners.push(fn)},querySelector(s){assert.equal(s,'#bx [data-prob-round]');return root}};
 const window={WachakaSession:{record(...a){stat.push(a)},unit(n){return n+' pts'}}};
 const context={window,document:doc,crypto,esc,G:{players:structuredClone(people),cur:0},avx:(p,h)=>'<svg data-name="'+esc(p.name)+'" data-height="'+h+'"></svg>',nb:'<button onclick="nextTurn()">Siguiente turno</button>',frame:(type,html)=>'<div data-frame="'+type+'">'+html+'</div>',sfx(){},say(){},drink(p,n,opts){awards.push([p.name,n,opts.why])},mpCapture(){},mpEmit(kind,d){events.push([kind,arr(d)])},clearTimeout,setTimeout,show(html){scene=html;const m=html.match(/data-prob-round="([^"]+)" data-prob-phase="([^"]+)"/);
  const prog={innerHTML:''},slot={innerHTML:''};root=m?{dataset:{probRound:m[1],probPhase:m[2]},querySelector(s){return s==='[data-prob-slot]'&&m[2]==='vote'?slot:s==='[data-prob-progress]'?prog:null}}:null;reports.push(html);
 }};
 vm.createContext(context);vm.runInContext(src,context);const M=window.WachakaProbable;
 if(guestId)M.enableGuest({id:guestId,send:async(st,a)=>{sends.push([guestId,st,arr(a)])}});else M.enableHost({});
 return {M,context,scene:()=>scene,slot:()=>root?.querySelector('[data-prob-slot]'),root:()=>root,show:context.show};
}
const h=page(),a=page('ana'),b=page('beto'),c=page('cata');
h.M.start('Olvidará su <llave>');
assert(h.scene().includes('Olvidará su &lt;llave&gt;?'));
assert(!h.scene().includes('Siguiente turno'));
assert(h.slot().innerHTML.includes('data-private'));
assert(h.slot().innerHTML.includes('Dani'));
const broadcast=()=>{const d=events.at(-1)[1];for(const p of [a,b,c]){if(!p.root()||p.root().dataset.probPhase!==d.phase)p.show(h.scene());p.M.renderGuest(d);p.M.afterPublicHTML();}};
broadcast();
const click=(page,k,t)=>{const b={dataset:{probAction:k,probTarget:t},disabled:false};const e={target:{closest(){return b}},preventDefault(){},stopImmediatePropagation(){}};return page.M.guestClick(e);};
assert(!a.slot().innerHTML.includes('Votar por Ana'));assert(a.slot().innerHTML.includes('Votar por Beto'));
assert(click(a,'select',1));assert(a.slot().innerHTML.includes('aria-pressed="true"'));
assert(click(a,'vote'));assert.equal(sends.length,1);assert.equal(sends[0][2].text,'privado');
assert(!h.scene().includes('aria-pressed="true"'));
const sendRow=(row)=>h.M.dispatch({player_id:row[0],stage:row[1],action:row[2]});
sendRow(sends[0]);broadcast();assert(a.slot().innerHTML.includes('Voto registrado'));assert(!b.slot().innerHTML.includes('aria-pressed="true"'));
assert.equal(h.M.active(),true);
const k=events.at(-1)[1].id+':vote';
sendRow(['fake',k,{type:'probable-vote',target:1}]);
sendRow(['beto','stale',{type:'probable-vote',target:0}]);assert.equal(events.at(-1)[1].voted[1],false);
assert.equal(sendRow(sends[0]),true);assert.equal(events.at(-1)[1].voted.filter(Boolean).length,1);
// Local starts choosing; another remote vote must not reset the local choice.
function local(k,t){const b={dataset:{probAction:k,probTarget:t},disabled:false};listeners[0]({target:{closest(){return b}},preventDefault(){}});}
local('local-open');local('select',1);assert(h.slot().innerHTML.includes('aria-pressed="true"'));
click(c,'select',1);click(c,'vote');sendRow(sends.at(-1));broadcast();assert(h.slot().innerHTML.includes('aria-pressed="true"'));
click(b,'select',0);click(b,'vote');sendRow(sends.at(-1));broadcast();
assert.equal(awards.length,0);assert(h.M.active());
local('local-vote');broadcast();
assert.equal(h.M.active(),false);
assert.deepEqual(awards,[['Beto',2,'Quién es más probable']]);
assert(h.scene().includes('Siguiente turno'));assert(h.scene().includes('2 pts'));
assert.deepEqual(arr(events.at(-1)[1].counts),[1,3,0,0]);
assert(!Object.hasOwn(events.at(-1)[1],'votes'));
assert.equal(b.root().dataset.probPhase,'result');
assert.deepEqual(stat,[['vote',0,1],['vote',1,3],['vote',2,0],['vote',3,0]]);
sendRow(sends.at(-1));assert.equal(awards.length,1);
for(const p of [a,b,c,h])p.M.stop();
console.log('PASS: 1–8, authenticated remote/local, no self/doubles/invalid stages, concurrent local and remote, private controls, revealed aggregates, no ties payouts, exactly once and stats.');
