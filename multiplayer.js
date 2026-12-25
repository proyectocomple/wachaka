/* Wachaka multiplayer: capa de red inicial para demo. No modifica el juego original. */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://pzqnrtrddjniamjzdjcs.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_7qiGCTbbXEKlzmc688W2CA_NuVdiUDd';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const makeCode = () => Math.random().toString(36).slice(2, 7).toUpperCase();
const makeToken = () => crypto.randomUUID();

export async function createRoom(initialState = {}) {
  const code = makeCode();
  const hostKey = makeToken();
  const { error } = await supabase.from('wachaka_rooms').insert({
    code, host_key: hostKey, state: initialState, players: [], status: 'lobby'
  });
  if (error) throw error;
  return { code, hostKey };
}

export async function getRoom(code) {
  const { data, error } = await supabase.from('wachaka_rooms')
    .select('code,status,state,players,updated_at').eq('code', code.toUpperCase()).single();
  if (error) throw error;
  return data;
}

// character debe ser el objeto que ya usa el editor de personajes del juego.
export async function joinRoom(code, character) {
  const room = await getRoom(code);
  const player = { id: makeToken(), character, joined_at: new Date().toISOString() };
  const players = [...(room.players || []), player];
  const { error } = await supabase.from('wachaka_rooms')
    .update({ players, updated_at: new Date().toISOString() }).eq('code', room.code);
  if (error) throw error;
  return { playerId: player.id, room: { ...room, players } };
}

export async function publishState(code, state, players, status = 'playing') {
  const { error } = await supabase.from('wachaka_rooms')
    .update({ state, players, status, updated_at: new Date().toISOString() })
    .eq('code', code.toUpperCase());
  if (error) throw error;
}

export function watchRoom(code, onUpdate) {
  const channel = supabase.channel(`wachaka-${code.toUpperCase()}`)
    .on('postgres_changes', {
      event: 'UPDATE', schema: 'public', table: 'wachaka_rooms',
      filter: `code=eq.${code.toUpperCase()}`
    }, payload => onUpdate(payload.new))
    .subscribe();
  return () => supabase.removeChannel(channel);
}

// Integrar en el HTML original:
// 1) Importar estas funciones desde un <script type="module">.
// 2) Al crear partida, guardar G serializado con publishState().
// 3) Tras cada acción que cambie G, volver a publicar estado.
// 4) En clientes invitados, watchRoom() + reconstruir UI desde el estado recibido.
// 5) No enviar secretos/respuestas que deban permanecer ocultos en state.
