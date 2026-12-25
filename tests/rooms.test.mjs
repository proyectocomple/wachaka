import assert from 'node:assert/strict';
import fs from 'node:fs';
const code=fs.readFileSync(new URL('../multiplayer.js',import.meta.url),'utf8').replace(/^import .*?;$/m,'const createClient=()=>globalThis.mockDb;');
const rows=new Map(),events=new Map(),channels=[],calls=[];
let filters=[];
const query=table=>{
 let key,record;
 const chain={
  insert(x){rows.set(x.code,{...x});calls.push('insert');return Promise.resolve({error:null})},
  select(){return chain},eq(field,value){key=value;filters.push([table,field,value]);return chain},
  maybeSingle(){return Promise.resolve({data:rows.get(key)||null,error:null})},gt(){return chain},
  order(){return chain},limit(){return Promise.resolve({data:events.get(key)||[],error:null})}
 };return chain
};
const signal=()=>channels.forEach(c=>c.handlers.forEach(h=>h({new:{seq:1,at_ms:0,kind:'dice',payload:{}}})));
globalThis.mockDb={
 from:query,rpc(name,p){calls.push(name);if(name==='wachaka_join_v2'){const r=rows.get(p.p_code);r.players.push(p.p_player);return Promise.resolve({data:r,error:null})}
 if(name==='wachaka_append_events_v2'){events.set(p.p_code,p.p_events);return Promise.resolve({error:null})}throw new Error(name)},
 channel(name){const c={name,handlers:[],on(type,params,cb){c.handlers.push(cb);return c},subscribe(cb){queueMicrotask(cb);return c}};channels.push(c);return c},removeChannel(c){channels.splice(channels.indexOf(c),1)}
};
const m=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const room=await m.createRoom(),errors=[],updates=[],received=[];
const stop=m.watchRoom(room.code.toLowerCase(),x=>updates.push(x),e=>errors.push(e));
const sub=m.watchEvents(room.code.toLowerCase(),x=>received.push(...x),e=>{if(e)errors.push(e)});
await m.joinRoom(room.code.toLowerCase(),{name:'Test'});
await m.publishEvents(room.code.toLowerCase(),room.hostKey,[{seq:1,at_ms:0,kind:'dice',payload:{}}]);
signal();await new Promise(r=>setTimeout(r,50));
await sub.refresh();stop();sub.close();
assert.equal(updates.at(-1).players.length,1);assert(received.some(r=>r.seq===1));
assert.equal(errors.length,0);assert(filters.every(([, ,v])=>v===room.code));
assert(calls.includes('wachaka_join_v2'));assert(calls.includes('wachaka_append_events_v2'));
console.log('PASS: importación, crear sala, entrar, normalizar código, suscripciones, recuperación y publicación.');
