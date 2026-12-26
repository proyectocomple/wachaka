import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../animations.css',import.meta.url),'utf8');
const code=index.slice(index.indexOf('const tokenMoves='),index.indexOf('/* =====================================================================',index.indexOf('const tokenMoves=')));
let reduce=false,now=0,id=0,frames=new Map();
function part(){return {attrs:{},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]}}}
function token(){const classes=new Set(),pose=part(),shadow=part();return {dataset:{},isConnected:true,pose,shadow,style:{transform:'',setProperty(k,v){this[k]=v}},querySelector:s=>s==='.tk-pose'?pose:shadow,classList:{contains:k=>classes.has(k),add:k=>classes.add(k),remove:(...ks)=>ks.forEach(k=>classes.delete(k)),toggle(k,b){b?classes.add(k):classes.delete(k)}}}}
const a=token(),b=token(),G={players:[{pos:0},{pos:2}],cur:0};
const sandbox={G,NC:4,matchMedia:()=>({matches:reduce}),cellXY:i=>[[0,0],[90,0],[90,90],[0,90]][i],$:id=>id==='#tk0'?a:id==='#tk1'?b:null,cu:()=>G.players[0],document:{querySelectorAll:()=>[]},syncStatus(){},mpCapture(){},performance:{now:()=>now},requestAnimationFrame(fn){frames.set(++id,fn);return id},cancelAnimationFrame(i){frames.delete(i)}};
vm.runInNewContext(code,sandbox);
function tick(time){now=time;const all=[...frames.values()];frames.clear();for(const f of all)f(now)}
sandbox.placeAll();assert.equal(a.dataset.tile,'0');assert.equal(a.style.transform,'translate(45px, 78px)');
G.players[0].pos=1;sandbox.placeAll(0,295,0,false);
assert.equal(a.style['--fx'],1);assert.equal(a.style.transitionDuration,'0ms');assert(a.classList.contains('hop'));assert(!b.classList.contains('hop'));assert.equal(frames.size,1);
tick(112.1);assert.match(a.pose.attrs.transform,/translate\(0 -23\.00\)/);assert(a.style.transform!=='translate(135px, 78px)'&&a.style.transform!=='translate(45px, 78px)');
const mid=a.style.transform;sandbox.placeAll();assert.equal(a.style.transform,mid);assert(a.classList.contains('hop'));
tick(295);assert.equal(a.style.transform,'translate(135px, 78px)');assert.equal(a.pose.attrs.transform,undefined);assert(!a.classList.contains('hop'));assert.equal(frames.size,0);
G.players[0].pos=0;sandbox.placeAll(0,520,1,true);tick(471.8);assert.equal(a.style['--fx'],-1);assert(a.classList.contains('hop-final'));assert.match(a.pose.attrs.transform,/translate\(0 -41\.00\)/);assert.notEqual(a.style.transform,'translate(135px, 78px)');
tick(690.2);assert.equal(a.style.transform,'translate(45px, 78px)');assert.match(a.pose.attrs.transform,/scale\(1\.240 0\.760\)/);tick(815);assert.equal(a.style.transform,'translate(45px, 78px)');assert(!a.classList.contains('hop-final'));
reduce=true;G.players[0].pos=3;sandbox.placeAll(0,295,0,false);tick(927.1);assert.match(a.pose.attrs.transform,/translate\(0 -14\.26\)/);assert.notEqual(a.style.transform,'translate(45px, 168px)');tick(1110);assert.equal(a.style.transform,'translate(45px, 168px)');assert(!a.classList.contains('hop'));
G.players[0].pos=0;sandbox.placeAll();sandbox.placeAll(0,295,3,false);assert.equal(a.style.transform,'translate(45px, 168px)');tick(1405);assert.equal(a.style.transform,'translate(45px, 78px)');
assert.match(css,/#sv \.tk\.hop \.puppet,#sv \.tk\.hop \.shd\{animation:none!important\}/);
assert.match(index,/class="tk-pose"/);
assert.match(index,/placeAll\(d\.player,[^;]+d\.from[^;]+\);stepFx/);
assert.match(index,/placeAll\(index,ms,from,final\);mpEmit\('hop'/);
assert.match(index,/HOP_QUICK=295,HOP_FINAL=520/);
console.log('PASS: salto rápido y llegada diferenciada, salto SVG cuadro a cuadro, interpolación real de posición y pose, conservación con instantáneas, recuperación del origen, dirección, duración, movimiento reducido visible y limpieza.');
