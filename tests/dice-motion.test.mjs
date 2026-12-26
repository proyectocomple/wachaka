import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const src=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'),css=fs.readFileSync(new URL('../animations.css',import.meta.url),'utf8');
const code=src.slice(src.indexOf('const diceMotions='),src.indexOf('const SUITS=',src.indexOf('const diceMotions=')));
let now=0,id=0,frames=new Map(),reduced=false;const classes=new Set(['rolling']);
const el={isConnected:true,classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)},style:{removeProperty(k){delete this[k]}}};
const sandbox={window:{WachakaMotion:{reduced:()=>reduced}},performance:{now:()=>now},requestAnimationFrame(fn){frames.set(++id,fn);return id},cancelAnimationFrame(i){frames.delete(i)}};
vm.runInNewContext(code,sandbox);
function tick(t){now=t;let all=[...frames.values()];frames.clear();for(const f of all)f(t)}
sandbox.diceMotion(el,'roll');assert(classes.has('wa-js-dice'));const first=el.style.transform;tick(72.6);assert.notEqual(el.style.transform,first);assert.match(el.style.transform,/translateY\(-12\.00px\)/);el.innerHTML='<svg>new face</svg>';tick(140);assert.notEqual(el.style.transform,first);
classes.delete('rolling');classes.add('land');sandbox.diceMotion(el,'land');assert.equal(frames.size,1);tick(220);assert.match(el.style.transform,/scale\(1\.150, 0\.880\)/);tick(640);assert(!classes.has('land'));assert(!classes.has('wa-js-dice'));assert.equal(el.style.transform,undefined);assert.equal(frames.size,0);
reduced=true;classes.add('rolling');sandbox.diceMotion(el,'roll');assert.equal(frames.size,0);
assert.match(css,/#die\.wa-js-dice,#die\.wa-js-dice svg\{animation:none!important\}/);
assert.match(src,/diceMotion\(dz,'roll'\);mpEmit\('dice'/);assert.match(src,/diceMotion\(z,'roll'\)/);assert.match(src,/diceMotion\(z,'land'\)/);
console.log('PASS: dado estable cuadro a cuadro, caras reemplazadas sin reiniciar movimiento, aterrizaje, modo reducido y reproducción remota.');
