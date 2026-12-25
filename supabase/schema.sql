-- Wachaka v2: migración idempotente de la demo. Mantiene salas previas.
-- DEMO: lectura anónima por código; no subir datos sensibles.
create table if not exists public.wachaka_rooms (
 code text primary key, host_key text not null,
 status text not null default 'lobby' check (status in ('lobby','playing','finished')),
 state jsonb not null default '{}'::jsonb, players jsonb not null default '[]'::jsonb,
 updated_at timestamptz not null default now()
);
create table if not exists public.wachaka_events (
 room_code text not null references public.wachaka_rooms(code) on delete cascade,
 seq integer not null check(seq > 0), at_ms bigint not null check(at_ms >= 0),
 kind text not null, payload jsonb not null default '{}'::jsonb,
 primary key(room_code,seq)
);
alter table public.wachaka_rooms enable row level security;
alter table public.wachaka_events enable row level security;
drop policy if exists "demo read rooms" on public.wachaka_rooms;
drop policy if exists "demo create rooms" on public.wachaka_rooms;
drop policy if exists "demo update rooms" on public.wachaka_rooms;
drop policy if exists "demo read events" on public.wachaka_events;
create policy "demo read rooms" on public.wachaka_rooms for select to anon using (true);
create policy "demo create rooms" on public.wachaka_rooms for insert to anon with check (status='lobby' and players='[]'::jsonb);
create policy "demo read events" on public.wachaka_events for select to anon using (true);
-- Clientes anónimos solo consultan datos públicos; nunca reciben host_key.
revoke all on public.wachaka_rooms from anon;
grant select(code,status,state,players,updated_at) on public.wachaka_rooms to anon;
grant insert(code,host_key,status,state,players) on public.wachaka_rooms to anon;
revoke all on public.wachaka_events from anon;
grant select on public.wachaka_events to anon;
-- Unirse atómicamente: no se pierden jugadores que se conectan a la vez.
create or replace function public.wachaka_join_v2(p_code text,p_player jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare r public.wachaka_rooms%rowtype;
begin
 select * into r from public.wachaka_rooms where code=p_code for update;
 if not found then raise exception 'Sala no encontrada'; end if;
 if r.status<>'lobby' then raise exception 'La partida ya comenzó'; end if;
 if jsonb_array_length(r.players)>=8 then raise exception 'La sala está llena'; end if;
 if jsonb_typeof(p_player->'character') is distinct from 'object' then raise exception 'Personaje inválido'; end if;
 update public.wachaka_rooms set players=players||jsonb_build_array(p_player),updated_at=now() where code=p_code returning * into r;
 return to_jsonb(r)-'host_key';
end $$;
-- Identidad de host, orden consecutivo e inserción idempotente de reintentos.
create or replace function public.wachaka_append_events_v2(p_code text,p_host text,p_events jsonb)
returns void language plpgsql security definer set search_path=pg_catalog,public as $$
declare r public.wachaka_rooms%rowtype; e jsonb; n integer; last_seq integer;
begin
 select * into r from public.wachaka_rooms where code=p_code for update;
 if not found or r.host_key is distinct from p_host then raise exception 'No autorizado como host'; end if;
 if jsonb_typeof(p_events) is distinct from 'array' or jsonb_array_length(p_events)>40 then raise exception 'Lote inválido'; end if;
 select coalesce(max(seq),0) into last_seq from public.wachaka_events where room_code=p_code;
 for e in select value from jsonb_array_elements(p_events) loop
  n:=(e->>'seq')::integer;
  if n<=last_seq then continue; end if;
  if n<>last_seq+1 then raise exception 'Secuencia incompleta'; end if;
  insert into public.wachaka_events(room_code,seq,at_ms,kind,payload)
   values(p_code,n,(e->>'at_ms')::bigint,e->>'kind',coalesce(e->'payload','{}'::jsonb));
  last_seq:=n;
 end loop;
 if r.status='lobby' and last_seq>0 then
  update public.wachaka_rooms set status='playing',updated_at=now() where code=p_code;
 end if;
end $$;
revoke all on function public.wachaka_join_v2(text,jsonb) from public;
revoke all on function public.wachaka_append_events_v2(text,text,jsonb) from public;
grant execute on function public.wachaka_join_v2(text,jsonb) to anon;
grant execute on function public.wachaka_append_events_v2(text,text,jsonb) to anon;
-- Realtime + recuperación por consulta periódica si la conexión se corta.
do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='wachaka_events') then
  alter publication supabase_realtime add table public.wachaka_events;
 end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='wachaka_rooms') then
  alter publication supabase_realtime add table public.wachaka_rooms;
 end if;
end $$;
