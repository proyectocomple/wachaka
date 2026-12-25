import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const start=src.indexOf('const hx=h=>'),end=src.indexOf('const av=(p,h)=>',start);
assert(start>0&&end>start);
const ctx=vm.createContext({});
vm.runInContext(src.slice(start,end)+'\nglobalThis.art={build,HAIR,HAIR_REFINED,DEF,N,SK,HC,CC,PC};',ctx);
const {build,HAIR,HAIR_REFINED,DEF,N,SK,HC,CC,PC}=ctx.art;
assert.equal(N.hair.length,14);
assert.equal(N.fit.length,7);
assert.equal(N.pants.length,7);
const changed=new Set([3,6,7,8]);
for(let i=0;i<N.hair.length;i++){
 const old=HAIR('#F7CB45')[i],now=HAIR_REFINED('#F7CB45')[i];
 const serialize=x=>JSON.stringify([x.b,x.f,x.h?.('#5e3426',SK[1])]);
 assert.equal(serialize(old)===serialize(now),!changed.has(i),'hair ID '+i);
 if(changed.has(i))assert(!now.h?.('#5e3426',SK[1]).includes('#ffffff'));
}
for(let p=0;p<N.pants.length;p++)for(let f=0;f<N.fit.length;f++)for(let h=0;h<N.hair.length;h++){
 const o={...DEF,hair:h,hc:h%HC.length,skin:h%SK.length,fit:f,pants:p,fc:(f+h)%CC.length,pc:(p+h)%PC.length,body:h%3,bh:.82+(h%3)*.2};
 const svg=build(o,118);
 assert(svg.startsWith('<svg class="av" viewBox="-26 -43 48 '));
 assert.match(svg,/style="height:[\d.]+px;width:[\d.]+px"/); // board token sizing contract
 assert(!/NaN|undefined/.test(svg));
 assert.match(svg,/<\/svg>$/);
 const height=Number(svg.match(/style="height:([\d.]+)px/)[1]);
 const expected=118*(57+21.6*Math.min(1.22,Math.max(.82,o.bh))*1.12)/85;
 assert(Math.abs(height-expected)<1e-8);
 const head=build(o,80,'head');
 assert.match(head,/viewBox="-20 -43 38 46"/);
 assert(!/NaN|undefined/.test(head));
}
assert(src.includes('class="bgm" viewBox="0 0 1440 900"'));
assert(src.includes('./ui.css?v=361'));
console.log('PASS: índices y paletas, cuatro peinados mate, 686 combinaciones, tamaño de ficha, vistas de editor y fondo.');
