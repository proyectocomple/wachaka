import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const start=src.indexOf('const hx=h=>'),end=src.indexOf('const av=(p,h)=>',start);
assert(start>0&&end>start);
const ctx=vm.createContext({});
vm.runInContext(src.slice(start,end)+'\nglobalThis.art={build,HAIR,HAIR_REFINED,DEF,N,SK,SKN,HC,CC,PC,CCN,PCN};',ctx);
const {build,HAIR,HAIR_REFINED,DEF,N,SK,SKN,HC,CC,PC,CCN,PCN}=ctx.art;
assert.equal(N.hair.length,14);
assert.equal(N.fit.length,7);
assert.equal(N.pants.length,7);
assert.equal(N.fit[3],"Overol");
assert.equal(N.pants[3],"Calza");
assert.equal(SK.length,9);
assert.equal(SKN[8],"Caramelo");
assert.deepEqual([...SK].slice(0,8),["#FCE6D4","#F2BF9C","#E5AD84","#D2966A","#B3764E","#8E583A","#734730","#593828"]);
assert.equal(SK[8],"#C3865C");
assert(src.includes("skin:[[0,1,2,3,8,4,5,6,7],[0,1,2,3,8,4,5,6,7]]"));
assert(src.includes("skin:SK.length"));
assert.equal(CC.length,42); assert.equal(PC.length,38);
assert.equal(CCN.length,CC.length); assert.equal(PCN.length,PC.length);
assert.deepEqual([...CC].slice(0,24),["#2D2C31","#45494F","#573626","#7A5033","#B38A5C","#C9924F","#DCC8A8","#F4E7CE","#EFEBE2","#A1A6AD","#434B5C","#27385C","#5575D0","#98BFDB","#2A6650","#68763F","#ADD9BC","#7A2E40","#94354D","#C0643F","#EC6E58","#E4B047","#EE9BB0","#9878D6"]);
assert.deepEqual([...PC].slice(0,20),["#46598C","#2B3A5C","#2B2A2F","#45494F","#573626","#7A5033","#B38A5C","#948060","#DCCDB0","#F4EAD5","#F2F4F8","#9096A0","#273656","#68763F","#2F6F5E","#6A2234","#B85650","#76658A","#93ADE8","#D0A235"]);
assert(src.includes('fc:CC.length,pants:7,pc:PC.length'));
assert(src.includes('const wt=W*.9,wb=W*.62'));
assert(src.includes('const capeHem=Array.from({length:7}'));
for(let i=0;i<CC.length;i++)for(let j=0;j<PC.length;j++) {
 const svg=build({...DEF,fc:i,pc:j,fit:2,pants:3},118);
 assert(!/NaN|undefined/.test(svg));
 assert(svg.includes(CC[i])&&svg.includes(PC[j]));
}
// A plain poncho and shirt each have exactly one decorative garment path.
for(const fit of [2,4])for(const body of [0,1,2])for(const fc of [0,3,15,40]){
 const svg=build({...DEF,fit,body,fc},118);
 const detail=svg.match(/<g clip-path="url\(#w\d+c\)">([\s\S]*?)<\/g>/);
 assert(detail,"Garment clip group missing");
 assert.equal((detail[1].match(/<path /g)||[]).length,1);
 assert(!detail[1].includes('stroke='));
}
const changed=new Set([3,6,7,8,10,12]);
for(let i=0;i<N.hair.length;i++){
 const old=HAIR('#F7CB45')[i],now=HAIR_REFINED('#F7CB45')[i];
 const serialize=x=>JSON.stringify([x.b,x.f,x.h?.('#5e3426',SK[1])]);
 assert.equal(serialize(old)===serialize(now),!changed.has(i),'hair ID '+i);
 if(changed.has(i))assert(!now.h?.('#5e3426',SK[1]).includes('#ffffff'));
 if([10,12].includes(i)){assert(!now.f.some(x=>x.includes('fill="#000"')));assert.equal(now.h("#5e3426"),"");}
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
assert(src.includes('./ui.css?v=362'));
console.log('PASS: índices y paletas, seis peinados mate y tono nuevo, 686 combinaciones, tamaño de ficha, vistas de editor y fondo.');
