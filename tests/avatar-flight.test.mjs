import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const src=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const code=src.slice(src.indexOf('const flyingAvatars='),src.indexOf('async function verdict',src.indexOf('const flyingAvatars=')));
let now=0,id=0,frames=new Map(),reduce=false,mobile=true,emitted=[],clones=[];
function element(rect={left:100,top:100,width:40,height:42},isArt=false){let ks=new Set();let el={isConnected:true,dataset:{},style:{setProperty(k,v){this[k]=v}},classList:{add(...k){k.forEach(x=>ks.add(x))},remove(...k){k.forEach(x=>ks.delete(x))},contains:k=>ks.has(k)},getBoundingClientRect:()=>rect,setAttribute(){},remove(){this.isConnected=false},querySelector(){return isArt?null:el.art}};if(!isArt)el.art=element(rect,true);return el}
const old=element({left:100,top:300,width:40,height:42}),next=element({left:220,top:300,width:40,height:42}),to=element({left:100,top:400,width:40,height:42});
const G={cur:1,players:[{name:'Ana'},{name:'Beto'}],jmp:1};
const document={body:{dataset:{role:'player'},appendChild(el){clones.push(el)}},querySelectorAll:()=>[old,next],createElement:()=>element()};
const sandbox={document,G,$:()=>to,PCOL:['#fff','#222'],SHEET:()=>mobile,matchMedia:()=>({matches:reduce}),innerWidth:390,innerHeight:780,performance:{now:()=>now},requestAnimationFrame(fn){frames.set(++id,fn);return id},cancelAnimationFrame(i){frames.delete(i)},setTimeout(){},mpEmit:(k,d)=>emitted.push([k,d.player]),sfx(){},avx:p=>'<svg>'+p.name+'</svg>'};vm.runInNewContext(code,sandbox);
function tick(t){now=t;let fs=[...frames.values()];frames.clear();fs.forEach(f=>f(t))}
sandbox.jumpTo(1);assert.equal(G.jmp,0);assert(next.classList.contains('avatar-flight-source'));assert(to.classList.contains('avatar-flight-target'));assert(clones[0].isConnected);
tick(210);assert.match(clones[0].style.transform,/translate3d\(/);tick(420);assert(!clones[0].isConnected);assert(!next.classList.contains('avatar-flight-source'));assert(!to.classList.contains('avatar-flight-target'));assert.equal(to.style.opacity,'');
reduce=true;sandbox.backJump(0,{left:100,top:400,width:40,height:42},'#fff');assert(old.classList.contains('avatar-flight-source'));tick(595);assert(clones.some(x=>x.dataset.flight==='out'&&x.isConnected));tick(770);assert(!old.classList.contains('avatar-flight-source'));
assert.deepEqual(emitted,[['avatar',1],['avatarBack',0]]);
assert.match(src,/data-turn-player="\$\{G.cur\}"/);assert.match(src,/mpOutgoingAvatar=\{idx,rect:avatarRect\(prev\)\}/);
assert.doesNotMatch(code,/if\(SHEET\(\)\)\{G.jmp=0/);
console.log('PASS: vuelo entrante/saliente móvil, geometría SVG, modo reducido, restauración de avatares y captura del panel previo en invitados.');
