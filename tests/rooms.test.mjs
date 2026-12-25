import assert from 'node:assert/strict';
import fs from 'node:fs';
const code=fs.readFileSync(new URL('../multiplayer.js',import.meta.url),'utf8').replace(/^import .*?;$/m,'const createClient=()=>globalThis.mockDb;');
const rows=new Map(),events=new Map(),channels=[],calls=[],cards=new Map(),tokens=new Map(),actions=[],hints=[];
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
 from:query,rpc(name,p){calls.push(name);
 if(name==='wachaka_capabilities_v3')return Promise.resolve({data:3,error:null});
 if(name==='wachaka_join_v3'){const r=rows.get(p.p_code);r.players.push(p.p_player);tokens.set(p.p_token,p.p_player.id);return Promise.resolve({data:r,error:null})}
 if(name==='wachaka_store_card_v3'){cards.set(p.p_scene+'|'+p.p_player,p.p_answer);return Promise.resolve({data:null,error:null})}
 if(name==='wachaka_read_card_v3')return Promise.resolve({data:cards.get(p.p_scene+'|'+tokens.get(p.p_token))??null,error:null});
 if(name==='wachaka_submit_v3'){actions.push({id:actions.length+1,player_id:tokens.get(p.p_token),stage:p.p_stage,action:p.p_action});return Promise.resolve({error:null})}
 if(name==='wachaka_read_actions_v3')return Promise.resolve({data:actions.filter(a=>a.id>p.p_after),error:null});
 if(name==='wachaka_join_v2'){const r=rows.get(p.p_code);r.players.push(p.p_player);return Promise.resolve({data:r,error:null})}
 if(name==='wachaka_append_events_v2'){events.set(p.p_code,p.p_events);return Promise.resolve({error:null})}throw new Error(name)},
 channel(name){const c={name,handlers:[],events:[],on(type,params,cb){c.handlers.push(cb);if(type==='broadcast')c.events.push({event:params.event,cb});return c},subscribe(cb){queueMicrotask(()=>cb('SUBSCRIBED'));return c},send(m){hints.push(m);for(const e of c.events)if(e.event===m.event)queueMicrotask(()=>e.cb({payload:m.payload}));return Promise.resolve('ok')}};channels.push(c);return c},removeChannel(c){channels.splice(channels.indexOf(c),1)}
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

assert.equal(await m.interactionAvailable(),true);
const A=await m.joinInteractive(room.code,{name:'Ana'}),B=await m.joinInteractive(room.code,{name:'Beto'});
assert.notEqual(A.token,B.token);
assert(!JSON.stringify(rows.get(room.code)).includes(A.token));
await m.storePrivateCard(room.code,room.hostKey,'scene',A.playerId,7);
assert.equal(await m.readPrivateCard(room.code,A.token,'scene'),7);
assert.equal(await m.readPrivateCard(room.code,B.token,'scene'),null);
const receivedActions=[];const off=m.watchActions(room.code,room.hostKey,e=>receivedActions.push(e),e=>{if(e)errors.push(e)});
await m.submitAction(room.code,B.token,'stage',{type:'vote',value:7});
await new Promise(r=>setTimeout(r,160));off();
assert.equal(receivedActions.length,1);assert.equal(receivedActions[0].player_id,B.playerId);assert(hints.some(x=>x.event==='action-ready'));assert(hints.filter(x=>x.event==='action-ready').every(x=>Object.keys(x.payload).length===0));
console.log('PASS: RPC v3, credenciales independientes, carta privada y envío de acción al host (transporte simulado).');
