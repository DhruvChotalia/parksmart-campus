-- ParkSmart Campus — database schema
-- Run in Supabase → SQL Editor (or `supabase db push` with the Supabase CLI).
-- Then run `npm run seed` to load the campus, and `npm run simulate` to start live availability.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Campus reference data
-- ---------------------------------------------------------------------------
create table if not exists public.buildings (
  id        text primary key,
  name      text not null,
  code      text not null,
  x1 real not null, x2 real not null, z1 real not null, z2 real not null,
  h         real not null default 12,
  aliases   text[] not null default '{}'
);

create table if not exists public.lots (
  id           text primary key,
  name         text not null,
  x1 real not null, x2 real not null, z1 real not null, z2 real not null,
  permits      text[] not null check (permits <@ array['student','staff','visitor','accessible']::text[] and cardinality(permits) > 0),
  acc          int  not null default 0 check (acc >= 0),
  ev           int  not null default 0 check (ev >= 0),
  hours        text not null default '',
  rate         text not null default '',
  demand       real not null default 0.8 check (demand between 0 and 2),
  visitor_peak boolean not null default false,
  drive        real[] not null,
  closed       boolean not null default false,
  closure      text,
  updated_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Live state
-- ---------------------------------------------------------------------------
-- One row per lot. `occ` holds one character per stall ('1' = occupied), in the
-- deterministic stall order produced by src/lib/layout.ts. Seven small rows keep
-- Realtime traffic tiny compared with one row per stall.
create table if not exists public.lots_live (
  lot_id     text primary key references public.lots(id) on delete cascade,
  occ        text not null default '' check (occ ~ '^[01]*$'),
  updated_at timestamptz not null default now()
);

-- Single-row simulated clock shared by every client and the simulator.
create table if not exists public.sim_state (
  id         int primary key default 1 check (id = 1),
  minute     real not null default 520,
  speed      real not null default 2.4,
  running    boolean not null default false,
  updated_at timestamptz not null default now()
);

-- Staff alerts pushed to drivers (closures, blocked entrances, events).
create table if not exists public.broadcasts (
  id         uuid primary key default gen_random_uuid(),
  lot_id     text references public.lots(id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 80),
  body       text not null default '' check (char_length(body) <= 240),
  severity   text not null default 'info' check (severity in ('info','ok','warn','bad')),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- Occupancy history for usability-study analysis and the final report.
create table if not exists public.occupancy_log (
  id         bigserial primary key,
  lot_id     text not null references public.lots(id) on delete cascade,
  sim_minute real not null,
  occupied   int  not null,
  capacity   int  not null,
  logged_at  timestamptz not null default now()
);
create index if not exists occupancy_log_lot_idx on public.occupancy_log (lot_id, logged_at desc);

-- ---------------------------------------------------------------------------
-- People
-- ---------------------------------------------------------------------------
create table if not exists public.staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);

create table if not exists public.user_state (
  user_id          uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  permit           text not null default 'student' check (permit in ('student','staff','visitor')),
  accessible       boolean not null default false,
  car_lot          text references public.lots(id) on delete set null,
  car_stall        int check (car_stall >= 0),
  car_saved_minute int,
  updated_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where user_id = auth.uid());
$$;

-- Drivers mark the stall they parked in without needing write access to lots_live.
create or replace function public.occupy_stall(p_lot text, p_stall int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'sign-in required';
  end if;
  update public.lots_live
     set occ = overlay(occ placing '1' from p_stall + 1 for 1),
         updated_at = now()
   where lot_id = p_lot and p_stall >= 0 and p_stall < length(occ);
end;
$$;
grant execute on function public.occupy_stall(text, int) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.buildings     enable row level security;
alter table public.lots          enable row level security;
alter table public.lots_live     enable row level security;
alter table public.sim_state     enable row level security;
alter table public.broadcasts    enable row level security;
alter table public.occupancy_log enable row level security;
alter table public.staff         enable row level security;
alter table public.user_state    enable row level security;

-- Everyone (including signed-out visitors) can read campus and live data.
create policy "read buildings"  on public.buildings  for select using (true);
create policy "read lots"       on public.lots       for select using (true);
create policy "read live"       on public.lots_live  for select using (true);
create policy "read clock"      on public.sim_state  for select using (true);
create policy "read broadcasts" on public.broadcasts for select using (true);

-- Only staff can change lots, live occupancy, the clock, and alerts.
create policy "staff update lots"   on public.lots       for update using (public.is_staff()) with check (public.is_staff());
create policy "staff write live"    on public.lots_live  for all    using (public.is_staff()) with check (public.is_staff());
create policy "staff update clock"  on public.sim_state  for update using (public.is_staff()) with check (public.is_staff());
create policy "staff add alerts"    on public.broadcasts for insert with check (public.is_staff());
create policy "staff remove alerts" on public.broadcasts for delete using (public.is_staff());
create policy "staff read log"      on public.occupancy_log for select using (public.is_staff());

-- Users see whether they are staff, and manage only their own saved state.
create policy "see own staff row" on public.staff for select using (user_id = auth.uid());
create policy "own user state"    on public.user_state for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.lots, public.lots_live, public.sim_state, public.broadcasts;
alter table public.broadcasts replica identity full;

insert into public.sim_state (id) values (1) on conflict (id) do nothing;
