import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'),css=fs.readFileSync(new URL('../ui.css',import.meta.url),'utf8');
const JS=html.slice(html.indexOf('const pick=(n,g,gv,exclude)'),html.indexOf('const okFail='));
const players=[{name:'Ana',g:0},{name:'Beto',g:1}],received=[];
let picker;
function mockButton(count,idx){
 const classes=new Set(count?['on']:[]);
 const gc={dataset:{},innerHTML:''};
 return {dataset:{i:String(idx),c:String(count)},classList:{toggle(k,v){v?classes.add(k):classes.delete(k)},contains(k){return classes.has(k)}},setAttribute(){},querySelector:q=>q==='.gc'?gc:null,closest:()=>picker,gc};
}
function setPicker(mode,n,values){
 const buttons=values.map(mockButton),apply={disabled:false},left={textContent:''};
 picker={dataset:{mode,n:String(n)},innerHTML:'',querySelectorAll(sel){return sel.includes('.on')?buttons.filter(b=>b.classList.contains('on')):buttons},querySelector(sel){return sel==='.btn.ok'?apply:sel==='.gl'?left:null},buttons,apply,left};return picker;
}
const ctx=vm.createContext({window:{},G:{players},document:{querySelector(sel){return sel.includes('.pkw')?picker:null}},$:sel=>({addEventListener(){}}),autoTurn(){},esc:String,avx:()=>'<svg class="av"></svg>',drink:(p,n)=>received.push([p.name,n]),sfx(){},performance:{now:()=>0},SIPT:0});
vm.runInContext(JS,ctx);
const fixed=vm.runInContext('pick(3,0,0)',ctx);
assert(fixed.includes('por persona')&&!fixed.includes('pk-name')&&fixed.includes('aria-label="Ana"')&&fixed.includes('×3'));
assert(fixed.includes('data-c="3"')&&fixed.includes('data-mode="fixed"'));
const del=vm.runInContext('pick(3,void 0,1)',ctx);assert(del.includes('por repartir')&&del.includes('data-mode="total"')&&del.includes('Aplicar sorbos'));
setPicker('fixed',3,[1,0]);ctx.b=picker.buttons[0];vm.runInContext('setPickCount(b,3)',ctx);assert(picker.buttons[0].gc.innerHTML.includes('×3'));vm.runInContext('applyPick(3)',ctx);assert.deepEqual(received,[['Ana',3]]);assert(picker.innerHTML.includes('Reparto confirmado')&&picker.innerHTML.includes('×3'));
setPicker('total',3,[1,2]);vm.runInContext('giveSync(document.querySelector("#bx .pkw"))',ctx);assert.equal(picker.apply.disabled,false);assert(picker.buttons[1].gc.innerHTML.includes('×2'));
vm.runInContext('applyPick(3)',ctx);assert.deepEqual(received,[['Ana',3],['Ana',1],['Beto',2]]);assert(picker.innerHTML.includes('3 sorbos en total'));
setPicker('fixed',2,[2,2]);vm.runInContext('giveReset()',ctx);assert(picker.buttons.every(x=>x.dataset.c==='0'));
assert(css.includes('.pk::before,#bx .pkw .pk::after{display:none!important')&&css.includes('.beer-icons'));
console.log('PASS: cervezas en ambos modos, sin nombres visibles y accesibles; selección fija, total, contador, resumen y borrado correctos.');
