/* Supabase: sala + diario durable de eventos. La clave anon es pública;
   nunca colocar una service_role aquí. */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const SUPABASE_URL = 'https://pzqnrtrddjniamjzdjcs.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_7qiGCTbbXEKlzmc688W2CA_NuVdiUDd';
let client;
function db(){
  if(!client){
    if(!SUPABASE_URL.startsWith('https://')||SUPABASE_ANON_KEY.startsWith('PEGA_'))
      throw new Error('Configura SUPABASE_URL y SUPABASE_ANON_KEY en multiplayer.js.');
    client=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
  }
  return client;
}
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(5)),n=>alphabet[n%alphabet.length]).join('');
const makeToken=()=>crypto.randomUUID();
// Broadcast solo despierta el lector; el contenido siempre se lee del RPC
// autenticado o del diario Postgres. Ni claves, cartas ni acciones viajan aquí.
const signals=new Map();
function roomSignal(code){
 const key=String(code||'').trim().toUpperCase();
 if(signals.has(key))return signals.get(key);
 const listeners=new Map();
 let channel;
 try{channel=db().channel('wachaka-wake-'+key,{config:{broadcast:{ack:false,self:false}}})}
 catch{const fallback={ready:false,listen(){return()=>{}},send(){},close(){signals.delete(key)}};signals.set(key,fallback);return fallback}

 const signal={ready:false,
  listen(event,fn){if(!listeners.has(event))listeners.set(event,new Set());listeners.get(event).add(fn);return()=>listeners.get(event)?.delete(fn)},
  send(event,payload={}){if(!signal.ready||typeof channel.send!=='function')return;try{void Promise.resolve(channel.send({type:'broadcast',event,payload})).catch(()=>{})}catch{}},
  close(){signals.delete(key);signal.ready=false;listeners.clear();void db().removeChannel(channel)}
 };
 try{for(const event of ['action-ready','events-ready','join-ready','fast-events','fast-action','lobby-table','lobby-request','moon-frame'])channel.on('broadcast',{event},message=>{
  for(const fn of listeners.get(event)||[])try{fn(message?.payload||{})}catch(e){console.error('[Wachaka wake]',e)}
 });
 channel.subscribe(status=>{const was=signal.ready;signal.ready=status==='SUBSCRIBED';if(signal.ready&&!was)for(const fn of listeners.get('connected')||[])try{fn()}catch(e){console.error('[Wachaka connected]',e)}});}catch{signal.ready=false;}
 signals.set(key,signal);return signal;
}
const signingKeys=new Map(),guestSigners=new Map();
export function closeSignals(code){const key=String(code||'').trim().toUpperCase();signals.get(key)?.close();signingKeys.delete(key);clearTimeout(guestSigners.get(key)?.timer);guestSigners.delete(key)}
const encoder=new TextEncoder();
const maxFastBytes=80000;
const signature64=buffer=>btoa(String.fromCharCode(...new Uint8Array(buffer)));
export async function makeFastIdentity(){
 const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
 return {privateKey:pair.privateKey,publicKey:await crypto.subtle.exportKey('jwk',pair.publicKey)};
}
export async function importFastKey(jwk){
 if(!jwk||jwk.kty!=='EC'||jwk.crv!=='P-256'||jwk.d)return null;
 try{return await crypto.subtle.importKey('jwk',jwk,{name:'ECDSA',namedCurve:'P-256'},false,['verify'])}catch{return null}
}
export async function packFastEvents(code,rows,key){
 const body=JSON.stringify({code,events:rows}),bytes=encoder.encode(body);
 if(bytes.byteLength>maxFastBytes)return null;
 const signature=signature64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,bytes));
 return {body,signature};
}
export async function verifyFastEvents(code,packet,key){
 if(!key||typeof packet?.body!=='string'||packet.body.length>maxFastBytes||typeof packet.signature!=='string'||packet.signature.length>100)return [];
 try{
  const data=encoder.encode(packet.body);if(data.byteLength>maxFastBytes)return [];
  const sig=Uint8Array.from(atob(packet.signature),ch=>ch.charCodeAt(0));
  if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,sig,data))return [];
  const parsed=JSON.parse(packet.body);
  if(parsed.code!==code||!Array.isArray(parsed.events)||parsed.events.length>40)return [];
  return parsed.events.filter(r=>Number.isSafeInteger(r.seq)&&r.seq>0&&Number.isFinite(r.at_ms)&&typeof r.kind==='string');
 }catch{return []}
}
// Envío rápido con autenticidad del host. El almacenamiento durable sucede
// en paralelo; si el canal falla o la escena es enorme, Postgres entrega todo.
export async function broadcastEvents(code,rows){
 const signal=roomSignal(code),key=signingKeys.get(code);if(!signal.ready||!key||!rows?.length)return;
 let pack=[];
 async function emit(batch){if(!batch.length)return;const packet=await packFastEvents(code,batch,key);if(packet)signal.send('fast-events',packet)}
 for(const row of rows){
  const next=[...pack,row],bytes=encoder.encode(JSON.stringify({code,events:next})).length;
  if(bytes>maxFastBytes||next.length>40){await emit(pack);pack=[];if(encoder.encode(JSON.stringify({code,events:[row]})).length<=maxFastBytes)pack=[row]}
  else pack=next;
 }
 await emit(pack);
}


// El host aprende la clave de un jugador únicamente a través del RPC
// autenticado (el token de ese jugador nunca sale por Broadcast).
function registerFastPlayer(code){
 const signer=guestSigners.get(code);
 if(!signer||signer.registered||signer.registering||signer.tries>=5)return;
 signer.registering=true;signer.tries++;
 void (async()=>{
  try{
   const {error}=await db().rpc('wachaka_submit_v3',{p_code:code,p_token:signer.token,p_request:signer.request,p_stage:signer.stage,p_action:{type:'fast-register',key:signer.identity.publicKey}});
   if(error)throw error;
   if(guestSigners.get(code)!==signer)return;
   signer.registered=true;roomSignal(code).send('action-ready');
  }catch{
   if(guestSigners.get(code)===signer&&signer.tries<5)signer.timer=setTimeout(()=>{signer.timer=null;registerFastPlayer(code)},150);
  }finally{signer.registering=false}
 })();
}
const secretMoonGuess=a=>a?.type==='moon-input'&&Array.isArray(a.actions)&&a.actions.some(x=>x?.k==='guess');
async function broadcastAction(code,stage,action,request){
 const signer=guestSigners.get(code);if(!signer?.registered||!roomSignal(code).ready||action?.text||action?.type==='probable-vote'||action?.type==='imp-vote'||secretMoonGuess(action))return false; // texto y votos secretos solo por RPC autenticado
 const row={seq:1,at_ms:0,kind:'action',payload:{playerId:signer.id,stage,action,request}};
 const packet=await packFastEvents(code,[row],signer.identity.privateKey);
 if(packet){roomSignal(code).send('fast-action',{...packet,playerId:signer.id});return true;}return false;
}
// Mandos de Luna: el host confirma el último input en su frame firmado.
// Sin confirmación se reenvía y, si falla Realtime, se usa el RPC normal.
export function submitFastMoonAction(code,stage,action){
 if(action?.type!=='moon-input'||secretMoonGuess(action))return Promise.resolve(false);
 return broadcastAction(code,stage,action,makeToken());
}

// Mesa previa al juego: el host publica el orden firmado, repetido para
// quien llega tarde o recupera conexión. No escribe el diario ni sus tokens.
export async function broadcastLobbyTable(code,seq,players,session=null){
 const cleanCode=String(code||'').trim().toUpperCase(),key=signingKeys.get(cleanCode),signal=roomSignal(cleanCode);
 if(!key||!signal.ready||!Number.isSafeInteger(seq)||seq<1||!Array.isArray(players)||players.length>8)return;
 const packet=await packFastEvents(cleanCode,[{seq,at_ms:0,kind:'lobby-table',payload:{players,session}}],key);
 if(packet)signal.send('lobby-table',packet);
}
// Los invitados solicitan una instantánea al llegar o reconectar. Se deja de
// emitir constantemente cuando el orden permanece igual.
export function watchLobbyRequests(code,onRequest){
 const signal=roomSignal(code);let last=-Infinity;
 const reply=()=>{const now=performance.now();if(now-last<120)return;last=now;onRequest();};
 const off=signal.listen('lobby-request',reply),offJoin=signal.listen('join-ready',reply),offConnected=signal.listen('connected',reply);
 return ()=>{off();offJoin();offConnected();};
}
export function watchLobbyTable(code,publicKey,onSeats){
 const cleanCode=String(code||'').trim().toUpperCase(),key=importFastKey(publicKey),signal=roomSignal(cleanCode);let closed=false,last=0,inflight=0,retry=null;
 const request=()=>{if(!closed)signal.send('lobby-request')};
 const connect=()=>{request();if(retry===null)retry=setInterval(request,1500);};
 const offConnect=signal.listen('connected',connect);
 const off=signal.listen('lobby-table',async packet=>{
  if(closed||inflight>=4)return;inflight++;
  try{
   const rows=await verifyFastEvents(cleanCode,packet,await key),row=rows[0],players=row?.payload?.players;
   if(closed||rows.length!==1||row.kind!=='lobby-table'||row.seq<=last||!Array.isArray(players)||players.length>8||players.some(p=>!p||typeof p.character!=='object'||!p.character||(p.id!==null&&typeof p.id!=='string')))return;
   last=row.seq;clearInterval(retry);retry=null;onSeats(players,row.payload?.session||null);
  }finally{inflight--;}
 });
 connect();
 return ()=>{closed=true;clearInterval(retry);offConnect();off();};
}

// Frames efímeros de la arena, firmados por el host. No saturan Postgres.
export async function broadcastMoonFrame(code,frame){
 const key=signingKeys.get(code),signal=roomSignal(code);if(!key||!signal.ready||!frame||!Number.isSafeInteger(frame.seq))return;
 const packet=await packFastEvents(code,[{seq:frame.seq,at_ms:Math.max(0,Math.round(frame.t)),kind:'moon-frame',payload:frame}],key);
 if(packet)signal.send('moon-frame',packet);
}
export function watchMoonFrames(code,publicKey,onFrame){
 const cleanCode=String(code||'').trim().toUpperCase(),signal=roomSignal(cleanCode),key=importFastKey(publicKey);let closed=false,inflight=0;
 const off=signal.listen('moon-frame',async packet=>{if(closed||inflight>=4)return;inflight++;try{
  const rows=await verifyFastEvents(cleanCode,packet,await key),r=rows[0],f=r?.payload;
  if(!closed&&rows.length===1&&r.kind==='moon-frame'&&f?.seq===r.seq&&typeof f.id==='string')onFrame(f);
 }finally{inflight--}});
 return ()=>{closed=true;off()};
}

export async function createRoom(initialState={}){
  let identity=null;try{identity=await makeFastIdentity()}catch{}
  const roomState=identity?{...initialState,fastPublicKey:identity.publicKey}:initialState;
  for(let i=0;i<5;i++){
    const code=makeCode(),hostKey=makeToken();
    const {error}=await db().from('wachaka_rooms').insert({code,host_key:hostKey,state:roomState,players:[],status:'lobby'});
    if(!error){if(identity)signingKeys.set(code,identity.privateKey);roomSignal(code);return {code,hostKey};}
    if(error.code!=='23505')throw error;
  }
  throw new Error('No se pudo generar un código único.');
}
export async function getRoom(code) {
  const cleanCode = String(code || '').trim().toUpperCase();
  const { data, error } = await db()
    .from('wachaka_rooms')
    .select('code,status,state,players,updated_at')
    .eq('code', cleanCode)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Sala no encontrada.');
  return data;
}
export async function joinRoom(code, character){
  const cleanCode = String(code || '').trim().toUpperCase();
  const player = { id: makeToken(), character, joined_at: new Date().toISOString() };
  const { data, error } = await db().rpc('wachaka_join_v2', { p_code: cleanCode, p_player: player });
  if (error) throw error;
  roomSignal(cleanCode).send('join-ready');
  return { playerId: player.id, room: data };
}
export async function publishEvents(code, hostKey, events) {
  if (!events.length) return;
  const cleanCode = String(code || '').trim().toUpperCase();
  const { error } = await db().rpc('wachaka_append_events_v2', { p_code: cleanCode, p_host: hostKey, p_events: events });
  if (error) throw error;
  roomSignal(cleanCode).send('events-ready',{seq:events[events.length-1].seq});
}
export function watchRoom(code,onUpdate,onError=console.error){
  let closed=false,busy=false;
  const cleanCode=String(code||'').trim().toUpperCase();
  const refresh=async()=>{
    if(closed||busy)return;
    busy=true;
    try{const room=await getRoom(cleanCode);if(!closed)onUpdate(room);}
    catch(error){if(!closed)onError(error);}
    finally{busy=false;}
  };
  const channel=db().channel('wachaka-room-'+cleanCode+'-'+makeToken())
    .on('postgres_changes',{event:'UPDATE',schema:'public',table:'wachaka_rooms',filter:'code=eq.'+cleanCode},()=>void refresh())
    .subscribe(()=>void refresh());
  const unhint=roomSignal(cleanCode).listen('join-ready',()=>void refresh());
  const timer=setInterval(refresh,1000);void refresh();
  return (keepSignal=false)=>{closed=true;clearInterval(timer);unhint();void db().removeChannel(channel);if(!keepSignal)closeSignals(cleanCode);};
}
export function watchEvents(code,onRows,onError=console.error,fastPublicKey=null){
  let closed=false,busy=false,again=false,contiguous=0;
  const cleanCode=String(code||'').trim().toUpperCase();
  const received=new Set();
  const accept=rows=>{
    if(closed)return;
    for(const row of rows){if(row.seq>contiguous)received.add(row.seq);}
    while(received.delete(contiguous+1))contiguous++;
    if(rows.some(r=>r.kind==='board'))registerFastPlayer(cleanCode);
    if(rows.length)onRows(rows);
  };
  const refresh=async()=>{
    if(closed)return;if(busy){again=true;return;}
    busy=true;
    try{
      do {
        const before=contiguous;
        const {data,error}=await db().from('wachaka_events').select('seq,at_ms,kind,payload')
          .eq('room_code',cleanCode).gt('seq',before).order('seq',{ascending:true}).limit(100);
        if(error)throw error;accept(data||[]);
        if((data||[]).length<100||contiguous===before)break;
      }while(!closed);
      if(!closed)onError(null);
    }catch(e){if(!closed)onError(e);}
    finally{busy=false;if(again&&!closed){again=false;void refresh();}}
  };
  const channel = db().channel('wachaka-events-' + cleanCode + '-' + makeToken())
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'wachaka_events', filter: 'room_code=eq.' + cleanCode }, e => {
      accept([e.new]); if (e.new.seq > contiguous + 1) void refresh();
    }).subscribe(() => void refresh());
  const signal=roomSignal(cleanCode);let hintTimer=null,highestHint=0,inflight=0;
  const imported=importFastKey(fastPublicKey);
  const unfast=signal.listen('fast-events',async packet=>{
   if(closed||inflight>=8)return;inflight++;
   try{
    const key=await imported,rows=await verifyFastEvents(cleanCode,packet,key);
    if(closed||!rows.length)return;
    accept(rows);
    if(rows.some(r=>r.seq>contiguous+1))void refresh();
   }finally{inflight--}
  });
  const unhint=signal.listen('events-ready',payload=>{
   if(!Number.isSafeInteger(payload.seq)||payload.seq<=contiguous)return;
   highestHint=Math.max(highestHint,payload.seq);
   if(hintTimer!==null)return;
   hintTimer=setTimeout(()=>{hintTimer=null;if(highestHint>contiguous)void refresh()},28);
  });
  const timer=setInterval(refresh,450);void refresh();
  return {refresh,close(){closed=true;clearInterval(timer);clearTimeout(hintTimer);unhint();unfast();void db().removeChannel(channel);closeSignals(cleanCode);}};
}

// v3: canal de acciones separado del diario visual, autenticado por
// token aleatorio de cada participante y por la clave privada del host.
export async function interactionAvailable(){
 const {data,error}=await db().rpc('wachaka_capabilities_v3');
 if(error){if(['PGRST202','42883'].includes(error.code))return false;throw error;}
 return Number(data)>=3;
}
export async function joinInteractive(code,character){
 code=String(code||'').trim().toUpperCase();
 const player={id:makeToken(),character,joined_at:new Date().toISOString()},token=makeToken()+makeToken();
 let identity=null;try{identity=await makeFastIdentity()}catch{}
 roomSignal(code);
 const {data,error}=await db().rpc('wachaka_join_v3',{p_code:String(code).trim().toUpperCase(),p_player:player,p_token:token});
 if(error)throw error;
 if(identity)guestSigners.set(code,{id:player.id,token,identity,registered:false,registering:false,tries:0,request:makeToken(),stage:makeToken(),timer:null});
 roomSignal(code).send('join-ready'); // conexión precalentada
 return {playerId:player.id,token,room:data};
}
export async function submitAction(code,token,stage,action,request=makeToken()){
 const signal=roomSignal(code);signal.send('action-ready');
 void broadcastAction(code,stage,action,request).catch(()=>{}); // no espera a Postgres
 const {error}=await db().rpc('wachaka_submit_v3',{p_code:code,p_token:token,p_request:request,p_stage:stage,p_action:action});
 if(error)throw error;
 signal.send('action-ready'); // verifica la acción ya persistida
}
export function watchActions(code,hostKey,onAction,onError=console.error){
 let after=0,closed=false,busy=false,again=false,timer=null,lastRead=-Infinity;
 const signal=roomSignal(code),playerKeys=new Map(),seenRequests=new Set(),seenActions=new Set();let fastInFlight=0;
 const canonical=value=>Array.isArray(value)?'['+value.map(canonical).join(',')+']':value&&typeof value==='object'?'{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}':JSON.stringify(value);
 function dispatchOnce(row){
  const fingerprint=canonical([row.player_id,row.stage,row.action]);
  if(seenActions.has(fingerprint))return;
  onAction(row);seenActions.add(fingerprint);
  if(seenActions.size>2048)seenActions.delete(seenActions.values().next().value);
 }
 const schedule=()=>{if(!closed){clearTimeout(timer);timer=setTimeout(()=>void refresh(),signal.ready?240:150)}};
 async function refresh(wake=false){
  if(closed)return;if(busy){if(wake)again=true;return;}
  clearTimeout(timer);if(wake&&performance.now()-lastRead<55){timer=setTimeout(()=>void refresh(true),55-(performance.now()-lastRead));return;}busy=true;lastRead=performance.now();
  try{
   let batch;
   do{
    const {data,error}=await db().rpc('wachaka_read_actions_v3',{p_code:code,p_host:hostKey,p_after:after});
    if(error)throw error;batch=data||[];
    for(const row of batch){
     if(closed)break;after=Math.max(after,Number(row.id));
     if(row.action?.type==='fast-register'){
      const key=await importFastKey(row.action.key);if(key)playerKeys.set(row.player_id,key);
     }else try{dispatchOnce(row)}catch(e){console.error('[Wachaka action]',e)}
    }
   }while(!closed&&batch.length===100);
   if(!closed)onError(null);
  }catch(e){if(!closed)onError(e)}finally{
   busy=false;if(again&&!closed){again=false;void refresh()}else schedule()
  }
 }
 const unhint=signal.listen('action-ready',()=>void refresh(true));
 const unfast=signal.listen('fast-action',async packet=>{
  const player=packet?.playerId,key=playerKeys.get(player);
  if(closed||!key||fastInFlight>=8)return;
  fastInFlight++;
  try{
   const rows=await verifyFastEvents(code,packet,key),row=rows[0],a=row?.payload;
   if(closed||rows.length!==1||row.kind!=='action'||a?.playerId!==player||typeof a.stage!=='string'||typeof a.request!=='string'||seenRequests.has(player+':'+a.request)||a.action?.type==='fast-register'||a.action?.type==='probable-vote'||a.action?.type==='imp-vote'||a.action?.text||secretMoonGuess(a.action))return;
   seenRequests.add(player+':'+a.request);if(seenRequests.size>1024)seenRequests.delete(seenRequests.values().next().value);
   try{dispatchOnce({player_id:player,stage:a.stage,action:a.action})}catch(e){console.error('[Wachaka fast action]',e)}
  }finally{fastInFlight--}
 });
 void refresh();
 return ()=>{closed=true;clearTimeout(timer);unhint();unfast();playerKeys.clear();seenRequests.clear();seenActions.clear();closeSignals(code)};
}
export async function storePrivateCard(code,hostKey,scene,player,answer){
 const {error}=await db().rpc('wachaka_store_card_v3',{p_code:code,p_host:hostKey,p_scene:scene,p_player:player,p_answer:answer});
 if(error)throw error;
}
export async function readPrivateCard(code,token,scene){
 const {data,error}=await db().rpc('wachaka_read_card_v3',{p_code:code,p_token:token,p_scene:scene});
 if(error)throw error;return data===null?null:Number(data);
}
