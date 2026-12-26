import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const win={addEventListener(){}},doc={addEventListener(){}},context=vm.createContext({window:win,document:doc,console,setTimeout,clearTimeout,setInterval,clearInterval});
for(const f of ['moon-arcade.js','moon-memory-find.js','moon-tug-tower.js','moon-drawing.js','moon-duel.js','moon.js'])vm.runInContext(fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'),context);
const modes=win.WachakaMoonModes,ctl=win.WachakaMoon,canon=x=>JSON.parse(JSON.stringify(x));
assert.equal(Object.values(modes).filter(m=>!m.duelOnly).length,7);const demo={n:4,players:[{name:'Ana'},{name:'Beto'},{name:'Cata'},{name:'Dani'}],teams:[0,1,0,1]};
const H={...demo,colors:['#a00','#0a0','#00a','#fa0'],name:i=>demo.players[i].name,esc:String,avatar:(i,x,y,h)=>`<g data-avatar="${i}" transform="translate(${x} ${y})"/>`,btn:(l,k,v,d)=>`<button ${d?'disabled':''}>${l}</button>`,secret:null};
let seed=123;const random=()=>((seed=(1664525*seed+1013904223)>>>0)/2**32);
for(const [name,m] of Object.entries(modes)){
 const ctx={...demo,random,duration:m.duration};
 assert(m.duration>=15000&&m.duration<=30000);
 const s=m.init(ctx);
 for(let t=0;t<m.duration;t+=200){m.tick(s,t,200,ctx);const v=m.snapshot(s,t,ctx),svg=m.render(v,t,H);assert(!/undefined|NaN/.test(svg),name+' SVG');assert(typeof svg==='string');for(let i=0;i<ctx.n;i++)assert(typeof m.controls(v,i,H)==='string',name+' controls');assert(!JSON.stringify(v).includes('"word":'),name+' private word');}
 assert.equal(m.scores(s,ctx).length,ctx.n);
}
const c={...demo,random,duration:26000},m=modes.micro.init(c);
const instant=modes.micro,initial=instant.snapshot(m,0,c),local=instant.localInit(initial,c,0),x=initial.p[0].x;
const inputs=[{at:100,v:[-1,0]},{at:650,v:[0,-1]},{at:1020,v:[1,1]},{at:1700,v:[0,0]}];
for(const a of inputs){assert(instant.localInput(local,{k:'steer',v:a.v},a.at));instant.localView(local,initial,a.at);}
const localAt=instant.localView(local,initial,2200).p[0];assert.notEqual(localAt.x,x);
for(const a of inputs){instant.tick(m,a.at+350,350,c);assert(instant.input(m,0,{k:'steer',v:a.v},a.at,c));}
instant.tick(m,2200,33,c);assert.deepEqual(canon(instant.snapshot(m,2200,c).p[0]),canon(localAt));
assert(!instant.input(m,0,{k:'steer',v:[2,1]},2400,c));
let moving=instant.init(c);instant.input(moving,0,{k:'steer',v:[-1,0]},0,c);instant.tick(moving,500,500,c);assert(moving.p[0].x<modes.micro.snapshot(modes.micro.init({...c,random:()=>.1}),0,c).p[0].x);instant.input(moving,0,{k:'steer',v:[0,0]},500,c);instant.tick(moving,1000,500,c);const stopped=moving.p[0].x;instant.tick(moving,1200,200,c);assert.equal(moving.p[0].x,stopped);
assert.equal(instant.controls(initial,0,{...H,t:0}).match(/<button/g).length,4);
// Grid movement completes a single tile even after a very short touch.
const grid=instant.init({...c,random:()=>.42}),gx=grid.p[0].x,gy=grid.p[0].y;
assert(instant.input(grid,0,{k:'steer',v:[-1,0]},20,c));
assert(instant.input(grid,0,{k:'steer',v:[0,0]},65,c));
instant.tick(grid,240,240,c);assert.equal(grid.p[0].x,gx-104);assert.equal(grid.p[0].y,gy);
instant.tick(grid,500,260,c);assert.equal(grid.p[0].x,gx-104);
const race=modes.semaforo,large={...c,n:8,players:Array.from({length:8},(_,i)=>({name:'P'+i})),teams:[0,1,0,1,0,1,0,1],duration:race.duration};
const raceView=race.snapshot(race.init(large),100),raceArt=race.render(raceView,100,{...H,...large,colors:Array(8).fill('#afa'),self:3});
assert.equal((raceArt.match(/data-racer=/g)||[]).length,8);
assert.equal((raceArt.match(/opacity="0.36"/g)||[]).length,7);
assert(raceArt.includes('TÚ')&&raceArt.includes('META'));assert(!/undefined|NaN/.test(raceArt));

const tug=modes.tug.init(c);for(let i=0;i<100;i++)modes.tug.input(tug,0,{k:'tap'},0,c);assert.equal(tug.taps[0],5);assert.equal(modes.tug.scores(tug,c)[0],0.5);
assert.deepEqual(canon(ctl.ranking([5,4,0,0]).winners),[0,1]);assert.deepEqual(canon(ctl.ranking([0,0,0,0]).winners),[]);
assert.equal(ctl.teamResult([4,1,4,1],c.teams).loser,1);assert.equal(ctl.teamResult([3,3,3,3],c.teams).loser,null);
assert(!ctl.validateInput({k:'stroke',v:[Infinity,0,1]}));assert(ctl.validateInput({k:'guess',v:'sopaipilla'}));
const left={k:'left'},right={k:'right'};
assert.equal(ctl.inputWindow(0,{first:2,serial:2,actions:[right]}),null);
assert.deepEqual(canon(ctl.inputWindow(0,{first:1,serial:2,actions:[left,right]})),{serial:2,actions:[left,right]});
assert.deepEqual(canon(ctl.inputWindow(1,{first:1,serial:2,actions:[left,right]})),{serial:2,actions:[right]});
assert.equal(ctl.inputWindow(2,{first:1,serial:2,actions:[left,right]}),null);
assert.equal(ctl.inputWindow(2,{first:3,serial:5,actions:[left]}),null);
assert(!ctl.validateInput({k:'find',r:-1,v:2}));assert(ctl.validateInput({k:'steer',v:[0,1],at:1250}));assert(!ctl.validateInput({k:'steer',v:[0,1],at:-1}));assert.deepEqual(canon(ctl.ranking([6,5,4,3],1).winners),[0]);
const duel=modes.duelo,duelCtx={...c,duration:15000,duel:[1,3]},ds=duel.init(duelCtx);assert(!duel.input(ds,0,{k:'reflex',r:0},ds.cues[0]+100,duelCtx));assert(duel.input(ds,1,{k:'reflex',r:0},ds.cues[0]+100,duelCtx));assert.equal(duel.scores(ds)[1],900);assert(!duel.input(ds,1,{k:'reflex',r:0},ds.cues[0]+200,duelCtx));assert(duel.input(ds,3,{k:'reflex',r:0},ds.cues[0]-100,duelCtx));assert.equal(duel.scores(ds)[3],0);
const d=modes.dibujo,dc={...c,duration:d.duration},s=d.init(dc),i=s.drawer,j=(i+1)%4;assert.equal(d.privateCode(s,j),null);assert(d.privateCode(s,i)>0);
assert(!d.input(s,j,{k:'stroke',v:[50,20,1]},1,dc));assert(d.input(s,i,{k:'stroke',v:[50,20,1]},1,dc));assert.equal(d.snapshot(s,2,dc).strokes.length,1);assert(!Object.hasOwn(d.snapshot(s,2,dc),'word'));assert(typeof d.result(s)==='string');
const f=modes.encuentra.init({...c,duration:25000});for(const person of f.people)for(const puzzle of person.deck)assert.notEqual(puzzle.base,puzzle.alt);
const light=modes.luces.init({...c,duration:24000});const v=modes.luces.snapshot(light,2500);assert.equal(v.flash,null);assert(!Object.hasOwn(v,'seq'));
const mp=fs.readFileSync(new URL('../multiplayer.js',import.meta.url),'utf8');assert(mp.includes('secretMoonGuess(action)')&&mp.includes('secretMoonGuess(a.action)')&&mp.includes("signal.send('moon-frame',packet)"));
console.log('PASS: siete modos, reglas y puntuaciones, recompensas, frames firmados y dibujo privado.');
