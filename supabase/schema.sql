-- SOLO DEMO: acceso anonimo abierto. No guardar datos personales ni usar en produccion.
create table if not exists public.wachaka_rooms (
  code text primary key,
  host_key text not null,
  status text not null default 'lobby' check (status in ('lobby','playing','finished')),
  state jsonb not null default '{}'::jsonb,
  players jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.wachaka_rooms enable row level security;
drop policy if exists "demo read rooms" on public.wachaka_rooms;
drop policy if exists "demo create rooms" on public.wachaka_rooms;
drop policy if exists "demo update rooms" on public.wachaka_rooms;
create policy "demo read rooms" on public.wachaka_rooms for select to anon using (true);
create policy "demo create rooms" on public.wachaka_rooms for insert to anon with check (true);
create policy "demo update rooms" on public.wachaka_rooms for update to anon using (true) with check (true);

-- Habilita Realtime para esta tabla desde Database > Publications si no aparece ya.
alter publication supabase_realtime add table public.wachaka_rooms;
