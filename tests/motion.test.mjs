import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const src=fs.readFileSync(new URL('../motion.js',import.meta.url),'utf8');
function make(url,system,stored){
 let mediaChange,storageChange,replaced,click;const events=[],root={dataset:{}},store=new Map(stored?[['wachaka-motion-mode-v1',stored]]:[]);
 const badge={},button={dataset:{},setAttribute(k,v){this[k]=v},querySelector:()=>badge,addEventListener(k,f){click=f}};
 const document={documentElement:root,getElementById:()=>button,readyState:'complete',dispatchEvent:e=>events.push(e.type)};
 const media={matches:system,addEventListener:(k,f)=>mediaChange=f};
 const window={location:{href:url},history:{replaceState(a,b,u){replaced=u}},matchMedia:()=>media,addEventListener:(k,f)=>storageChange=f};
 const sandbox={document,window,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},URL,Event:class{constructor(type){this.type=type}}};vm.runInNewContext(src,sandbox);
 return {root,store,button,window,events,click:()=>click(),changeMedia:v=>{media.matches=v;mediaChange()},replaced:()=>replaced,storageChange};
}
const a=make('https://example.org/wachaka/',true);
assert.equal(a.root.dataset.motion,'reduced');assert.equal(a.root.dataset.systemMotion,'reduced');a.click();assert.equal(a.root.dataset.motion,'full');assert.equal(a.store.get('wachaka-motion-mode-v1'),'full');a.changeMedia(false);assert.equal(a.root.dataset.motion,'full');a.click();assert.equal(a.root.dataset.motion,'reduced');a.click();assert.equal(a.root.dataset.motion,'full');assert.equal(a.window.WachakaMotion.mode,'auto');
const b=make('https://example.org/wachaka/?v=x&motion=full',true);
assert.equal(b.root.dataset.motion,'full');assert.equal(b.root.dataset.systemMotion,'reduced');assert.equal(b.replaced(),'https://example.org/wachaka/?v=x');assert.equal(b.store.get('wachaka-motion-mode-v1'),'full');assert.match(b.button.title,/sistema: reducido/);
const c=make('https://example.org/wachaka/',true,'full');assert.equal(c.root.dataset.motion,'full');c.storageChange({key:'wachaka-motion-mode-v1',newValue:'auto'});assert.equal(c.root.dataset.motion,'reduced');
console.log('PASS: preferencia del sistema, opción completa explícita, enlace persistente, retorno a automático, modo reducido y cambios locales.');
