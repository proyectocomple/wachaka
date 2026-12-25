/* ============================================================
 * Wachaka · Multiplayer v2
 * ============================================================
 * 
 * Event-sourcing + cola de animación.
 * 
 * El host publica EVENTOS (pequeños, ordenados por seq).
 * El cliente los encola y aplica uno por uno, esperando a que
 * cada animación termine antes de aplicar el siguiente.
 * 
 * El estado completo se publica a la DB cada ~1.2s (debounced)
 * solo para catch-up de clientes nuevos o desconectados.
 * 
 * Requiere: schema actual de wachaka_rooms. NO necesita migración.
 * ============================================================ */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://pzqnrtrddjniamjzdjcs.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_7qiGCTbbXEKlzmc688W2CA_NuVdiUDd';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  realtime: { params: { eventsPerSecond: 50 } },
});

const makeCode = () => Math.random().toString(36).slice(2, 7).toUpperCase();
const uuid = () => crypto.randomUUID();
const iso = () => new Date().toISOString();

// ---------------------------------------------------------------------------
// Salas
// ---------------------------------------------------------------------------

export async function createRoom(initialState = {}) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = makeCode();
    const hostKey = uuid();
    const { error } = await supabase.from('wachaka_rooms').insert({
      code,
      host_key: hostKey,
      state: { ...initialState, _meta: { seq: 0, snapshotAt: iso() } },
      players: [],
      status: 'lobby',
      updated_at: iso(),
    });
    if (!error) return { code, hostKey };
    if (error.code === '23505') continue; // código duplicado → reintentar
    throw error;
  }
  throw new Error('No se pudo crear la sala');
}

export async function fetchRoom(code) {
  const { data, error } = await supabase
    .from('wachaka_rooms')
    .select('*')
    .eq('code', code.toUpperCase())
    .single();
  if (error) throw error;
  return data;
}

// Ya no hace falta escribir al DB: la lista se maneja con presence.
export async function joinRoom(code) {
  const room = await fetchRoom(code);
  const playerId = uuid();
  return { playerId, room };
}

// ---------------------------------------------------------------------------
// Cliente de sala
// ---------------------------------------------------------------------------

export function createRoomClient(options) {
  const {
    code,
    isHost = false,
    hostKey = null,
    playerId,
    playerName = 'Jugador',
    playerCharacter = null,
    onEvent   = () => {}, // (ev) => void   ← encola animación aquí
    onState   = () => {}, // (state, {isSnapshot}) => void  ← rebuild UI (raro)
    onPlayers = () => {}, // (players[]) => void
    onStatus  = () => {}, // ('connecting'|'connected'|'reconnecting'|'error') => void
    onAction  = () => {}, // (action, actorId) => void  ← solo host
    snapshotDebounceMs = 1200,
  } = options;

  const roomCode = code.toUpperCase();

  let state          = null;
  let dbPlayers      = [];
  let presenceList   = [];
  let localSeq       = -1;
  let hostSeq        = 0;
  let status         = 'connecting';
  let channel        = null;
  let snapshotTimer  = null;
  let catchUpTimer   = null;
  let lastSnapshotAt = 0;
  let destroyed      = false;

  // Host: buffer para reenviar eventos perdidos
  const eventBuffer  = new Map(); // seq → ev
  const EVENT_BUF_MAX = 100;

  function setStatus(s) {
    if (status === s) return;
    status = s;
    onStatus(s);
  }

  function mergePlayers() {
    const byId = new Map();
    for (const p of dbPlayers)     byId.set(p.id, { ...p, online: false });
    for (const p of presenceList)  byId.set(p.id, { ...(byId.get(p.id) || {}), ...p, online: true });
    return [...byId.values()];
  }

  async function bootstrap() {
    try {
      setStatus('connecting');
      const room = await fetchRoom(roomCode);

      state     = room.state || {};
      dbPlayers = room.players || [];
      hostSeq   = state._meta?.seq ?? 0;
      localSeq  = hostSeq;

      onState(state, { isSnapshot: true });
      onPlayers(mergePlayers());

      await connectChannel();
    } catch (e) {
      console.error('[mp] bootstrap failed', e);
      setStatus('error');
      if (!destroyed) setTimeout(bootstrap, 2500);
    }
  }

  async function connectChannel() {
    if (channel) {
      try { await supabase.removeChannel(channel); } catch {}
    }

    channel = supabase.channel(`wachaka:${roomCode}`, {
      config: { broadcast: { self: true }, presence: { key: playerId } },
    });

    // ── Evento de juego ────────────────────────────────────────────────────
    channel.on('broadcast', { event: 'ev' }, ({ payload }) => {
      if (destroyed || !payload) return;
      handleIncomingEvent(payload);
    });

    // ── Snapshot (respuesta a req-snap) ────────────────────────────────────
    channel.on('broadcast', { event: 'snap' }, ({ payload }) => {
      if (destroyed || isHost || !payload || payload.seq <= localSeq) return;
      localSeq  = payload.seq;
      state     = payload.state;
      dbPlayers = payload.players || dbPlayers;
      onState(state, { isSnapshot: true });
      onPlayers(mergePlayers());
    });

    //
