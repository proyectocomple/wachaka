import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const window={}; vm.runInNewContext(fs.readFileSync(new URL('../seating.js',import.meta.url),'utf8'),{window});
const S=window.WachakaSeating,plain=x=>JSON.parse(JSON.stringify(x));
const sample='<svg viewBox="-26 -43 48 81.192"><defs><g transform="translate(0 -1.176) scale(1 1.12)"></g></defs><g transform="translate(0 -1.176) scale(1 1.12)"></g></svg>';
const seated=S.seatedAvatar(sample);assert.equal((seated.match(/scale\(1 0\.6832\)/g)||[]).length,2);assert(seated.includes('viewBox="-26 -43 48 71.757"'));assert.equal(S.seatedAvatar('<svg viewBox="0 0 10 10"/>'),'<svg viewBox="0 0 10 10"/>');
for(let n=1;n<=8;n++){
 const positions=plain(S.layout(n));assert.equal(positions.length,n);assert.equal(new Set(positions.map(p=>p.join(','))).size,n);
 assert(positions.every(p=>p.every(v=>v>=13&&v<=87)));
}
assert.deepEqual(plain(S.layout(4)),[[50,13],[87,50],[50,87],[13,50]]);
assert.deepEqual(plain(S.layout(8)),[[34,13],[66,13],[87,34],[87,66],[66,87],[34,87],[13,66],[13,34]]);
for(let n=1;n<=8;n++){
 const glasses=plain(S.glassPositions(n));assert.equal(glasses.length,n);assert.equal(new Set(glasses.map(p=>p.join(','))).size,n);assert(glasses.every(([x,y])=>x===20||x===180||y===20||y===180));
 const svg=S.tableArt(n);assert.equal((svg.match(/data-seat-glass=/g)||[]).length,n);assert(svg.includes('Queso'));
}
const local={name:'Local'},a={name:'Ana editada',_mpId:'a'},b={name:'Beto',_mpId:'b'};
const ordered=S.swap([local,a,b],0,2);assert.deepEqual(plain(ordered),[b,a,local]);
const rows=[{id:'a',character:{name:'Ana original'}},{id:'b',character:{name:'Beto'}},{id:'c',character:{name:'Cata'}}];
const changed=S.reconcile(ordered,rows,new Set(),x=>({...x}));assert.deepEqual(plain(changed),[b,a,local,{name:'Cata',_mpId:'c'}]);assert.equal(changed[1],a);
const excluded=S.reconcile(ordered,rows,new Set(['a']),x=>({...x}));assert.deepEqual(plain(excluded.map(x=>x.name)),['Beto','Local','Cata']);
assert.equal(changed[(1+changed.length-1)%changed.length].name,'Beto');
assert.equal(changed[(1+1)%changed.length].name,'Local');
const mp=fs.readFileSync(new URL('../multiplayer.js',import.meta.url),'utf8').replace(/^import .*?;$/m,'const createClient=()=>globalThis.mockLobbyDb;');
let inserted,channel,calls=0,packets=[];
globalThis.mockLobbyDb={
 from(){return {insert(x){inserted=x;return Promise.resolve({error:null})}}},
 rpc(){calls++;throw Error('Lobby must not access RPC')},
 channel(){const handlers={};channel={on(_t,p,f){handlers[p.event]=f;return this},subscribe(f){queueMicrotask(()=>f('SUBSCRIBED'));return this},send(m){packets.push(m);queueMicrotask(()=>handlers[m.event]?.({payload:m.payload}));return Promise.resolve('ok')}};return channel},
 removeChannel(){}
};
const m=await import('data:text/javascript;base64,'+Buffer.from(mp).toString('base64'));
const room=await m.createRoom();const received=[];
const stop=m.watchLobbyTable(room.code,inserted.state.fastPublicKey,p=>received.push(p));
const wait=()=>new Promise(r=>setTimeout(r,60));await wait();
const first=[{id:'a',character:{name:'Ana'}},{id:'b',character:{name:'Beto'}}];
await m.broadcastLobbyTable(room.code,2,first);await wait();assert.deepEqual(received,[first]);
const good=packets.at(-1).payload,body=JSON.parse(good.body);body.events[0].seq=3;body.events[0].payload.players.reverse();
await channel.send({event:'lobby-table',payload:{...good,body:JSON.stringify(body)}});await wait();assert.equal(received.length,1);
await m.broadcastLobbyTable(room.code,1,[...first].reverse());await wait();assert.equal(received.length,1);
await m.broadcastLobbyTable(room.code,4,[...first].reverse());await wait();assert.deepEqual(received.at(-1),[...first].reverse());assert.equal(calls,0);assert.equal(inserted.status,'lobby');
stop();await m.broadcastLobbyTable(room.code,5,first);await wait();assert.equal(received.length,2);
console.log('PASS: mesa cuadrada de 1-8, orden/exclusión/reconciliación, instantáneas autenticadas y sala abierta.');
