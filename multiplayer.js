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
export async function createRoom(initialState={}){
  for(let i=0;i<5;i++){
    const code=makeCode(),hostKey=makeToken();
    const {error}=await db().from('wachaka_rooms').insert({code,host_key:hostKey,state:initialState,players:[],status:'lobby'});
    if(!error)return {code,hostKey};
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
  return { playerId: player.id, room: data };
}
export async function publishEvents(code, hostKey, events) {
  if (!events.length) return;
  const cleanCode = String(code || '').trim().toUpperCase();
  const { error } = await db().rpc('wachaka_append_events_v2', { p_code: cleanCode, p_host: hostKey, p_events: events });
  if (error) throw error;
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
  const timer=setInterval(refresh,1800);void refresh();
  return ()=>{closed=true;clearInterval(timer);void db().removeChannel(channel);};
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
  const timer=setInterval(refresh,1000);void refresh();
  return {refresh,close(){closed=true;clearInterval(timer);void db().removeChannel(channel);}};
}
