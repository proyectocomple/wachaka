import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const start=src.indexOf('function trafficScene(');
const end=src.indexOf('function lowPolyScene(',start);
const ctx=vm.createContext({LPS:{bus:()=>'<path id="bus"/>',car:()=>'<path id="car"/>'}});
vm.runInContext(src.slice(start,end)+'\nglobalThis.traffic=trafficScene;',ctx);
for(const [w,y,h] of [[360,142,56],[630,140,60],[360,186,60],[1440,755,84]]) {
 const svg=ctx.traffic(w,y,h);
 const paths=[...svg.matchAll(/class="road-vehicle road-(bus|car)" transform="translate\(([^ ]+) 0\)">\s*<animateTransform attributeName="transform" type="translate" from="([^ ]+) 0" to="([^ ]+) 0" dur="([^"]+)s" begin="-([^"]+)s" repeatCount="indefinite"\/>\s*<g transform="translate\(0 ([^ ]+)\) scale\(([^ ]+) ([^\)]+)\)"/g)];
 assert.equal(paths.length,2);
 const [bus,car]=paths.map(m=>({name:m[1],x:+m[2],from:+m[3],to:+m[4],dur:+m[5],begin:+m[6],y:+m[7],sx:+m[8],sy:+m[9]}));
 assert(bus.from+155*bus.sx<0&&bus.to>w);
 assert(car.from-100*car.sy>w&&car.to<0);
 assert(bus.to>bus.from&&car.to<car.from&&bus.sx>0&&car.sx<0);
 assert(bus.x>0&&bus.x<w&&car.x>0&&car.x<w);
 assert(bus.dur>bus.begin&&car.dur>car.begin);
 assert(bus.y+55.5*bus.sy<y+h/2);
 assert(car.y+40*car.sy>y+h/2&&car.y+40*car.sy<y+h);
}
assert.equal(src.match(/trafficScene\(W,rT,rB-rT\)/g)?.length,2);
assert(src.includes('trafficScene(1440,755,84)'));
assert(src.includes("if(!stage.querySelector('.scene-bg'))"));
console.log('PASS: carriles opuestos, movimiento continuo visible desde el inicio, editor persistente y fondo animado.');
