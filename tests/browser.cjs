const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
 const file=path.join(root,req.url==='/'?'index.html':req.url.split('?')[0]);
 if(!file.startsWith(root)||!fs.existsSync(file)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':'text/html');
 res.end(fs.readFileSync(file));
});
const mock=`
const call=(kind,...args)=>window.testBackend(kind,args);
export const createRoom=(...x)=>call('create',...x);
export const getRoom=(...x)=>call('get',...x);
export const joinRoom=(...x)=>call('join',...x);
export const interactionAvailable=async()=>true;
export const joinInteractive=(...x)=>call('join',...x);
export const submitAction=(...x)=>call('action',...x);
export const storePrivateCard=(...x)=>call('store',...x);
export const readPrivateCard=(...x)=>call('read',...x);
export function watchActions(code,key,onAction){let after=0;const t=setInterval(async()=>{const rows=await call('actions',code,key,after);for(const row of rows){after=row.id;onAction(row)}},80);return()=>clearInterval(t)}
export const publishEvents=(...x)=>call('publish',...x);
export const broadcastEvents=async()=>{};
export function watchRoom(code,fn){const refresh=async()=>fn(await getRoom(code));refresh();const t=setInterval(refresh,120);return()=>clearInterval(t)}
export function watchEvents(code,fn,onError){let closed=false;const refresh=async()=>{if(closed)return;try{const rows=await call('events',code);fn(rows);onError(null)}catch(e){onError(e)}};refresh();const t=setInterval(refresh,110);return {refresh,close(){closed=true;clearInterval(t)}}}
`;
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
 try{
 let room,rows=[],throwOnce=true,readCount=0,attempts=0,actions=[],cards=new Map(),tokens=new Map();
 const backend=async (_,kind,args)=>{
  switch(kind){
    case 'create':room={code:'ABCDE',hostKey:'test',status:'lobby',players:[]};return {...room};
    case 'get':return structuredClone(room);
    case 'join':{const player={id:'p'+room.players.length,character:args[1]};room.players.push(player);const token='token-'+player.id;tokens.set(token,player.id);return {room:structuredClone(room),playerId:player.id,token}}
    case 'action':{const [,token,stage,action]=args;actions.push({id:actions.length+1,player_id:tokens.get(token),stage,action});return;}
    case 'actions':return actions.filter(x=>x.id>args[2]);
    case 'store':{const [,host,scene,player,answer]=args;assert.equal(host,'test');cards.set(scene+'|'+player,answer);return;}
    case 'read':return cards.get(args[2]+'|'+tokens.get(args[1]))??null;
    case 'publish':{
      attempts++;await new Promise(r=>setTimeout(r,80+Math.random()*110));
      const batch=args[2];
      for(const e of batch){if(rows.some(x=>x.seq===e.seq))continue;assert.equal(e.seq,rows.length+1);rows.push(structuredClone(e))}
      room.status='playing';
      if(throwOnce&&rows.some(x=>x.kind==='dice')){throwOnce=false;throw new Error('respuesta perdida tras guardar')}
      return;
    }
    case 'events':{
      readCount++;
      // deliberately omit a sequence from the next packet and return duplicates
      if(readCount%4===1)return rows.filter(r=>r.seq%3!==1).reverse();
      return rows.slice().reverse().concat(rows.slice(-2));
    }
  }
 };
 async function page(width,height){
  const context=await browser.newContext({viewport:{width,height}});
  await context.exposeBinding('testBackend',backend);
  await context.route('**/multiplayer.js*',route=>route.fulfill({contentType:'text/javascript',body:mock}));
  await context.route('https://**/*',route=>route.abort());
  const p=await context.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&m.text().includes('Wachaka MP'))errors.push(m.text())});
  await p.goto(url);await p.locator('#mp-host').waitFor();
  return p;
 }
 const errors=[];
 const host=await page(1200,850), a=await page(390,844), b=await page(900,750);
 await host.locator('#mp-host').click();
 await host.locator('.mp-code').waitFor();
 for(const [p,name] of [[a,'Ana'],[b,'Beto']]){
  await p.locator('#mp-join').click();
  await p.locator('#nm').fill(name);
  await p.locator('#mp-code').fill('ABCDE');
 }
 await Promise.all([a.locator('#mp-enter').click(),b.locator('#mp-enter').click()]);
 await host.waitForFunction(()=>document.querySelector('#mp-count').textContent.includes('2 jugadores'));
 for(const p of [a,b]){
  await p.locator('#mp-wait').waitFor();
  await p.evaluate(()=>{
    window.replay=[];
    const old=WachakaBridge.apply;
    WachakaBridge.apply=row=>{old(row);window.replay.push({seq:row.seq,kind:row.kind,payload:row.payload,time:performance.now(),pos:document.querySelector('#tk0')?.style.transform,scene:document.querySelector('#bx .ev .tg')?.textContent})};
  });
 }
 await host.locator('#go').click();
 await a.waitForFunction(()=>document.querySelector('#tk0')&&document.querySelector('#die'));
 await b.waitForFunction(()=>document.querySelector('#tk0')&&document.querySelector('#die'));
 await host.evaluate(()=>{DBG.die=5;DBG.card='A'});
 // Only the current player's phone can roll.
 const first=room.players[0].character.name==='Ana'?a:b, other=first===a?b:a;
 await first.locator('#bx').getByRole('button',{name:'Tirar dado'}).waitFor();
 assert.equal(await other.locator('#bx').getByRole('button',{name:'Tirar dado'}).isEnabled(),false);
 await first.locator('#bx').getByRole('button',{name:'Tirar dado'}).click();
 await Promise.all([a,b].map(p=>p.waitForFunction(()=>window.replay.some(e=>e.kind==='scene'&&/Rey/.test(e.scene||'')),{},{timeout:25000})));
 for(const p of [a,b]){
  const r=await p.evaluate(()=>window.replay);
  const hops=r.filter(e=>e.kind==='hop'),dice=r.filter(e=>e.kind==='dice');
  assert.deepEqual(hops.map(e=>e.payload.to),[1,2,3,4,5]);
  assert.equal(dice.filter(e=>e.payload.phase==='frame').length,8);
  assert.equal(dice.find(e=>e.payload.phase==='land').payload.face,5);
  assert.equal(new Set(r.map(e=>e.seq)).size,r.length);
  assert.deepEqual(r.map(e=>e.seq),Array.from({length:r.length},(_,i)=>i+1));
  const gap=hops.slice(1).map((e,i)=>Math.round(e.time-hops[i].time));
  assert(gap.every(x=>x>=450),JSON.stringify(gap));
  assert.equal(await p.locator('#host').isHidden(),true);
  assert.equal(await p.locator('#mp-guest-controls').count(),0);
  assert.equal(await p.locator('#sv').getAttribute('viewBox'),p===a?'0 0 540 810':'0 0 810 540');
  console.log('PASS',p===a?'mobile':'desktop','5 hops, 8 dice frames, ordered',gap,'ms');
 }
 // Force the actual guessing scene; verify neither journal nor the
 // non-active player's DOM contains the hidden value.
 await host.evaluate(()=>{DBG.pod=1;podcast()});
 await first.locator('#bx [data-mp-secret-back][aria-label^="Carta UNO:"]').waitFor({timeout:20000});
 await other.locator('#bx [data-mp-secret-back][aria-label="Carta secreta boca abajo"]').waitFor({timeout:20000});
 assert.equal(await other.locator('#bx [aria-label^="Carta UNO:"]').count(),0);
 const guessScene=rows.filter(r=>r.kind==='scene').at(-1);
 assert(!guessScene.payload.html.includes('Carta UNO:'));
 assert(!guessScene.payload.html.includes('data-secret-face'));
 assert.equal(await other.locator('#bx').getByRole('button',{name:'Alguien adivinó'}).isEnabled(),false);
 await first.locator('#bx').getByRole('button',{name:'Alguien adivinó'}).click();
 await first.locator('#bx').getByText('¿Quién adivinó?',{exact:false}).waitFor({timeout:20000});
 await first.locator('#bx').getByRole('button',{name:room.players.find(p=>p.character.name!==(first===a?'Ana':'Beto')).character.name}).click();
 await other.getByText(new RegExp('adivinó el')).waitFor({timeout:20000});
 // Repartir usando los avatares y botón originales, sin panel duplicado.
 await host.evaluate(()=>{show(frame('mm','<p>Reparte dos sorbos</p>'+pick(2,void 0,1))+nb)});
 await first.locator('#bx .pkw .pk').first().waitFor({timeout:20000});
 const target=first.locator('#bx .pkw .pk').last();await target.click();await target.click();
 await first.locator('#bx .pkw').getByRole('button',{name:'Aplicar sorbos'}).click();
 await host.locator('#bx .pkw .ok-t').waitFor();
 assert.equal(await host.locator('#bx .pkw .ok-t').innerText().then(x=>x.includes('2 sorbos')),true);
 assert.equal(await first.locator('#mp-guest-controls').count(),0);
 console.log('PASS: controles nativos, carta privada y reparto desde el celular');
 assert.equal(throwOnce,false);assert.equal(errors.length,0,errors.join('\n'));
 console.log('PASS retry after acknowledged commit, out-of-order packets, duplicates;',rows.length,'events;',attempts,'publish attempts');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
