import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const win={addEventListener(){}},doc={addEventListener(){}},context=vm.createContext({window:win,document:doc,console,setTimeout,clearTimeout,setInterval,clearInterval});
for(const f of ['moon-arcade.js','moon-memory-find.js','moon-tug-tower.js','moon-drawing.js','moon.js'])vm.runInContext(fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'),context);
const modes=win.WachakaMoonModes,ctl=win.WachakaMoon,canon=x=>JSON.parse(JSON.stringify(x));
assert.equal(Object.keys(modes).length,7);const demo={n:4,players:[{name:'Ana'},{name:'Beto'},{name:'Cata'},{name:'Dani'}],teams:[0,1,0,1]};
const H={...demo,colors:['#a00','#0a0','#00a','#fa0'],name:i=>demo.players[i].name,esc:String,avatar:(i,x,y,h)=>`<g data-avatar="${i}" transform="translate(${x} ${y})"/>`,btn:(l,k,v,d)=>`<button ${d?'disabled':''}>${l}</button>`,secret:null};
let seed=123;const random=()=>((seed=(1664525*seed+1013904223)>>>0)/2**32);
for(const [name,m] of Object.entries(modes)){
 const ctx={...demo,random,duration:m.duration};
 assert(m.duration>=15000&&m.duration<=30000);
 const s=m.init(ctx);
 for(let t=0;t<m.duration;t+=200){m.tick(s,t,200,ctx);const v=m.snapshot(s,t,ctx),svg=m.render(v,t,H);assert(!/undefined|NaN/.test(svg),name+' SVG');assert(typeof svg==='string');for(let i=0;i<ctx.n;i++)assert(typeof m.controls(v,i,H)==='string',name+' controls');assert(!JSON.stringify(v).includes('"word":'),name+' private word');}
 assert.equal(m.scores(s,ctx).length,ctx.n);
}
const c={...demo,random,duration:26000},m=modes.micro.init(c),at=m.obs[0].at;
const original=m.p[0].x;assert.equal(modes.micro.input(m,0,{k:'left'},100,c),true);assert.equal(m.p[0].x,original-1);
assert.equal(modes.micro.input(m,0,{k:'up'},240,c),true);
assert.equal(modes.micro.input(m,0,{k:'jump'},360,c),false);
assert.equal(modes.micro.input(m,0,{k:'left'},380,c),true);
assert.equal(modes.micro.input(m,0,{k:'left'},500,c),false); // edge
m.obs=[{at:0,lane:m.p[0].x,color:'#a00'}];m.p[0].score=12;
const collision=(126+m.p[0].y*74+42)/430*2360;
modes.micro.tick(m,collision,33,c);assert.equal(m.p[0].hits,1);assert.equal(m.p[0].score,4);
assert.equal(modes.micro.input(m,0,{k:'right'},collision+100,c),false);
const vMicro=modes.micro.snapshot(m,collision,c);assert(vMicro.p[0].stun>collision);assert.equal(modes.micro.controls(vMicro,0,{...H,t:collision}).match(/<button/g).length,4);
const tug=modes.tug.init(c);for(let i=0;i<100;i++)modes.tug.input(tug,0,{k:'tap'},0,c);assert.equal(tug.taps[0],5);assert.equal(modes.tug.scores(tug,c)[0],2.5);
assert.deepEqual(canon(ctl.ranking([5,4,0,0]).winners),[0,1]);assert.deepEqual(canon(ctl.ranking([0,0,0,0]).winners),[]);
assert.equal(ctl.teamResult([4,1,4,1],c.teams).loser,1);assert.equal(ctl.teamResult([3,3,3,3],c.teams).loser,null);
assert(!ctl.validateInput({k:'stroke',v:[Infinity,0,1]}));assert(ctl.validateInput({k:'guess',v:'sopaipilla'}));
const left={k:'left'},right={k:'right'};
assert.equal(ctl.inputWindow(0,{first:2,serial:2,actions:[right]}),null);
assert.deepEqual(canon(ctl.inputWindow(0,{first:1,serial:2,actions:[left,right]})),{serial:2,actions:[left,right]});
assert.deepEqual(canon(ctl.inputWindow(1,{first:1,serial:2,actions:[left,right]})),{serial:2,actions:[right]});
assert.equal(ctl.inputWindow(2,{first:1,serial:2,actions:[left,right]}),null);
assert.equal(ctl.inputWindow(2,{first:3,serial:5,actions:[left]}),null);
assert(!ctl.validateInput({k:'find',r:-1,v:2}));
const d=modes.dibujo,dc={...c,duration:d.duration},s=d.init(dc),i=s.drawer,j=(i+1)%4;assert.equal(d.privateCode(s,j),null);assert(d.privateCode(s,i)>0);
assert(!d.input(s,j,{k:'stroke',v:[50,20,1]},1,dc));assert(d.input(s,i,{k:'stroke',v:[50,20,1]},1,dc));assert.equal(d.snapshot(s,2,dc).strokes.length,1);assert(!Object.hasOwn(d.snapshot(s,2,dc),'word'));assert(typeof d.result(s)==='string');
const f=modes.encuentra.init({...c,duration:25000});for(const r of f.round)assert.equal(r.tiles.filter(p=>p.mark===r.mark).length,1);
const light=modes.luces.init({...c,duration:24000});const v=modes.luces.snapshot(light,2000);assert.equal(v.flash,null);assert(!Object.hasOwn(v,'seq'));
const mp=fs.readFileSync(new URL('../multiplayer.js',import.meta.url),'utf8');assert(mp.includes('secretMoonGuess(action)')&&mp.includes('secretMoonGuess(a.action)')&&mp.includes("signal.send('moon-frame',packet)"));
console.log('PASS: siete modos, reglas y puntuaciones, recompensas, frames firmados y dibujo privado.');
