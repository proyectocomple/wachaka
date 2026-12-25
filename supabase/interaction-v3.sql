-- Wachaka v3: acciones y secretos privados. Aplicar después de schema.sql.
-- No modifica ni elimina las tablas de eventos/salas de v2.
create table if not exists public.wachaka_player_tokens (
 room_code text not null references public.wachaka_rooms(code) on delete cascade,
 player_id text not null, token text not null,
 primary key(room_code,player_id), unique(room_code,token)
);
create table if not exists public.wachaka_actions (
 id bigint generated always as identity primary key,
 room_code text not null references public.wachaka_rooms(code) on delete cascade,
 player_id text not null, request_id text not null, stage text not null,
 action jsonb not null, created_at timestamptz not null default now(),
 unique(room_code,player_id,request_id)
);
create index if not exists wachaka_actions_room_id_idx on public.wachaka_actions(room_code,id);
create table if not exists public.wachaka_private_cards (
 room_code text not null references public.wachaka_rooms(code) on delete cascade,
 scene_id text not null, player_id text not null, answer integer not null check(answer between 1 and 9),
 primary key(room_code,scene_id,player_id)
);
alter table public.wachaka_player_tokens enable row level security;
alter table public.wachaka_actions enable row level security;
alter table public.wachaka_private_cards enable row level security;
revoke all on public.wachaka_player_tokens,public.wachaka_actions,public.wachaka_private_cards from public,anon,authenticated;

create or replace function public.wachaka_capabilities_v3()
returns integer language sql stable security definer set search_path=pg_catalog,public as $$ select 3 $$;

create or replace function public.wachaka_join_v3(p_code text,p_player jsonb,p_token text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare r public.wachaka_rooms%rowtype; pid text:=p_player->>'id';
begin
 if length(coalesce(p_token,''))<32 or length(p_token)>128 or length(coalesce(pid,''))<16 or length(pid)>128
   or jsonb_typeof(p_player->'character') is distinct from 'object' then raise exception 'Credenciales o personaje inválidos'; end if;
 select * into r from public.wachaka_rooms where code=p_code for update;
 if not found then raise exception 'Sala no encontrada'; end if;
 -- Permitir reintentos de la misma solicitud sin duplicar jugadores.
 if exists(select 1 from public.wachaka_player_tokens where room_code=p_code and player_id=pid and token=p_token) then
  return to_jsonb(r)-'host_key';
 end if;
 if r.status<>'lobby' then raise exception 'La partida ya comenzó'; end if;
 if jsonb_array_length(r.players)>=8 then raise exception 'La sala está llena'; end if;
 insert into public.wachaka_player_tokens(room_code,player_id,token) values(p_code,pid,p_token);
 update public.wachaka_rooms set players=players||jsonb_build_array(jsonb_build_object('id',pid,'character',p_player->'character','joined_at',p_player->>'joined_at')),updated_at=now() where code=p_code returning * into r;
 return to_jsonb(r)-'host_key';
end $$;

create or replace function public.wachaka_submit_v3(p_code text,p_token text,p_request text,p_stage text,p_action jsonb)
returns void language plpgsql security definer set search_path=pg_catalog,public as $$
declare pid text;
begin
 select player_id into pid from public.wachaka_player_tokens where room_code=p_code and token=p_token;
 if not found then raise exception 'Jugador no autorizado'; end if;
 if not exists(select 1 from public.wachaka_rooms where code=p_code and status='playing') then raise exception 'La partida no está activa'; end if;
 if length(coalesce(p_request,'')) not between 16 and 128 or length(coalesce(p_stage,'')) not between 16 and 128
  or jsonb_typeof(p_action) is distinct from 'object' or octet_length(p_action::text)>1024 then raise exception 'Acción inválida'; end if;
 if exists(select 1 from public.wachaka_actions where room_code=p_code and player_id=pid and request_id=p_request) then return; end if;
 if (select count(*) from public.wachaka_actions where room_code=p_code and player_id=pid and created_at>now()-interval '10 seconds')>35 then raise exception 'Demasiadas acciones'; end if;
 insert into public.wachaka_actions(room_code,player_id,request_id,stage,action) values(p_code,pid,p_request,p_stage,p_action)
 on conflict(room_code,player_id,request_id) do nothing;
end $$;

create or replace function public.wachaka_read_actions_v3(p_code text,p_host text,p_after bigint)
returns table(id bigint,player_id text,stage text,action jsonb) language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 if not exists(select 1 from public.wachaka_rooms where code=p_code and host_key=p_host) then raise exception 'Host no autorizado'; end if;
 return query select a.id,a.player_id,a.stage,a.action from public.wachaka_actions a
 where a.room_code=p_code and a.id>p_after order by a.id limit 100;
end $$;

create or replace function public.wachaka_store_card_v3(p_code text,p_host text,p_scene text,p_player text,p_answer integer)
returns void language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 if not exists(select 1 from public.wachaka_rooms where code=p_code and host_key=p_host) then raise exception 'Host no autorizado'; end if;
 if not exists(select 1 from public.wachaka_player_tokens where room_code=p_code and player_id=p_player) then raise exception 'Jugador no autorizado'; end if;
 insert into public.wachaka_private_cards(room_code,scene_id,player_id,answer) values(p_code,p_scene,p_player,p_answer)
 on conflict(room_code,scene_id,player_id) do nothing;
end $$;
create or replace function public.wachaka_read_card_v3(p_code text,p_token text,p_scene text)
returns integer language plpgsql security definer set search_path=pg_catalog,public as $$
declare pid text; n integer;
begin
 select player_id into pid from public.wachaka_player_tokens where room_code=p_code and token=p_token;
 if not found then raise exception 'Jugador no autorizado'; end if;
 select answer into n from public.wachaka_private_cards where room_code=p_code and scene_id=p_scene and player_id=pid;
 return n;
end $$;

revoke all on function public.wachaka_capabilities_v3(),public.wachaka_join_v3(text,jsonb,text),
 public.wachaka_submit_v3(text,text,text,text,jsonb),public.wachaka_read_actions_v3(text,text,bigint),
 public.wachaka_store_card_v3(text,text,text,text,integer),public.wachaka_read_card_v3(text,text,text) from public;
grant execute on function public.wachaka_capabilities_v3(),public.wachaka_join_v3(text,jsonb,text),
 public.wachaka_submit_v3(text,text,text,text,jsonb),public.wachaka_read_actions_v3(text,text,bigint),
 public.wachaka_store_card_v3(text,text,text,text,integer),public.wachaka_read_card_v3(text,text,text) to anon;
-- Actualizar la caché de funciones de PostgREST.
notify pgrst, 'reload schema';
