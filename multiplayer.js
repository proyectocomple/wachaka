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
 try{for(const event of ['action-ready','events-ready','join-ready'])channel.on('broadcast',{event},message=>{
  for(const fn of listeners.get(event)||[])try{fn(message?.payload||{})}catch(e){console.error('[Wachaka wake]',e)}
 });
 channel.subscribe(status=>{signal.ready=status==='SUBSCRIBED'});}catch{signal.ready=false;}
 signals.set(key,signal);return signal;
}
export function closeSignals(code){signals.get(String(code||'').trim().toUpperCase())?.close();}

export async function createRoom(initialState={}){
  for(let i=0;i<5;i++){
    const code=makeCode(),hostKey=makeToken();
    const {error}=await db().from('wachaka_rooms').insert({code,host_key:hostKey,state:initialState,players:[],status:'lobby'});
    if(!error){roomSignal(code);return {code,hostKey};}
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
  return ()=>{closed=true;clearInterval(timer);unhint();void db().removeChannel(channel);closeSignals(cleanCode);};
}
export function watchEvents(code,onRows,onError=console.error){
  let closed=false,busy=false,again=false,contiguous=0;
  const cleanCode=String(code||'').trim().toUpperCase();
  const received=new Set();
  const accept=rows=>{
    if(closed)return;
    for(const row of rows){if(row.seq>contiguous)received.add(row.seq);}
    while(received.delete(contiguous+1))contiguous++;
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
  const signal=roomSignal(cleanCode);let hintTimer=null,highestHint=0;
  const unhint=signal.listen('events-ready',payload=>{
   if(!Number.isSafeInteger(payload.seq)||payload.seq<=contiguous)return;
   highestHint=Math.max(highestHint,payload.seq);
   if(hintTimer!==null)return;
   hintTimer=setTimeout(()=>{hintTimer=null;if(highestHint>contiguous)void refresh()},28);
  });
  const timer=setInterval(refresh,450);void refresh();
  return {refresh,close(){closed=true;clearInterval(timer);clearTimeout(hintTimer);unhint();void db().removeChannel(channel);closeSignals(cleanCode);}};
}

// v3: canal de acciones separado del diario visual, autenticado por
// token aleatorio de cada participante y por la clave privada del host.
export async function interactionAvailable(){
 const {data,error}=await db().rpc('wachaka_capabilities_v3');
 if(error){if(['PGRST202','42883'].includes(error.code))return false;throw error;}
 return Number(data)>=3;
}
export async function joinInteractive(code,character){
 const player={id:makeToken(),character,joined_at:new Date().toISOString()},token=makeToken()+makeToken();
 roomSignal(code);
 const {data,error}=await db().rpc('wachaka_join_v3',{p_code:String(code).trim().toUpperCase(),p_player:player,p_token:token});
 if(error)throw error;
 roomSignal(code).send('join-ready'); // conexión precalentada
 return {playerId:player.id,token,room:data};
}
export async function submitAction(code,token,stage,action,request=makeToken()){
 const signal=roomSignal(code);signal.send('action-ready'); // despierta el host en paralelo con la escritura
 const {error}=await db().rpc('wachaka_submit_v3',{p_code:code,p_token:token,p_request:request,p_stage:stage,p_action:action});
 if(error)throw error;
 signal.send('action-ready'); // verifica la acción ya persistida
}
export function watchActions(code,hostKey,onAction,onError=console.error){
 let after=0,closed=false,busy=false,again=false,timer=null,lastRead=-Infinity;
 const signal=roomSignal(code);
 const schedule=()=>{if(!closed){clearTimeout(timer);timer=setTimeout(()=>void refresh(),signal.ready?240:150)}};
 async function refresh(wake=false){
  if(closed)return;if(busy){if(wake)again=true;return;}
  clearTimeout(timer);if(wake&&performance.now()-lastRead<55){timer=setTimeout(()=>void refresh(true),55-(performance.now()-lastRead));return;}busy=true;lastRead=performance.now();
  try{
   let batch;
   do{
    const {data,error}=await db().rpc('wachaka_read_actions_v3',{p_code:code,p_host:hostKey,p_after:after});
    if(error)throw error;batch=data||[];
    for(const row of batch){if(closed)break;after=Math.max(after,Number(row.id));try{onAction(row)}catch(e){console.error('[Wachaka action]',e)}}
   }while(!closed&&batch.length===100);
   if(!closed)onError(null);
  }catch(e){if(!closed)onError(e)}finally{
   busy=false;if(again&&!closed){again=false;void refresh()}else schedule()
  }
 }
 const unhint=signal.listen('action-ready',()=>void refresh(true));void refresh();
 return ()=>{closed=true;clearTimeout(timer);unhint();closeSignals(code)};
}
export async function storePrivateCard(code,hostKey,scene,player,answer){
 const {error}=await db().rpc('wachaka_store_card_v3',{p_code:code,p_host:hostKey,p_scene:scene,p_player:player,p_answer:answer});
 if(error)throw error;
}
export async function readPrivateCard(code,token,scene){
 const {data,error}=await db().rpc('wachaka_read_card_v3',{p_code:code,p_token:token,p_scene:scene});
 if(error)throw error;return data===null?null:Number(data);
}
