-- ─────────────────────────────────────────────────────────────────────
-- MONOPOSTO PIT WALL — Milestone 1 schema
-- PostgreSQL / Supabase. Run with `supabase db push` or paste into the
-- Supabase SQL editor, in file order.
-- ─────────────────────────────────────────────────────────────────────

create extension if not exists "pgcrypto";

-- ── profiles ─────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── rooms ────────────────────────────────────────────────────────────
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  driver_id uuid not null references auth.users (id) on delete cascade,
  engineer_id uuid references auth.users (id) on delete set null,
  status text not null default 'open' check (status in ('open', 'live', 'closed')),
  created_at timestamptz not null default now(),
  ended_at timestamptz,
  constraint rooms_two_distinct_seats check (engineer_id is null or engineer_id <> driver_id)
);

create index if not exists rooms_driver_idx on public.rooms (driver_id);
create index if not exists rooms_engineer_idx on public.rooms (engineer_id);

-- ── room_members ─────────────────────────────────────────────────────
create table if not exists public.room_members (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('driver', 'engineer')),
  online boolean not null default false,
  joined_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (room_id, user_id),
  -- exactly one driver seat and one engineer seat per room
  constraint room_members_one_seat_per_role unique (room_id, role)
);

create index if not exists room_members_user_idx on public.room_members (user_id);

-- ── race_sessions ────────────────────────────────────────────────────
create table if not exists public.race_sessions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  status text not null default 'live' check (status in ('live', 'finished')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  lap int check (lap between 0 and 9999),
  total_laps int check (total_laps between 1 and 9999),
  position int check (position between 1 and 99),
  compound text check (compound in ('SOFT', 'MEDIUM', 'HARD', 'INTERMEDIATE', 'WET')),
  tyre_wear_pct numeric(5, 2) check (tyre_wear_pct between 0 and 100),
  gap_ahead_s numeric(7, 3) check (gap_ahead_s >= 0),
  gap_leader_s numeric(7, 3) check (gap_leader_s >= 0),
  pit_status text not null default 'none' check (pit_status in ('none', 'requested', 'in_pit', 'done')),
  telemetry_source text not null default 'MANUAL' check (telemetry_source in ('MANUAL', 'AUTOMATIC')),
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now()
);

create index if not exists race_sessions_room_idx on public.race_sessions (room_id, started_at desc);
create unique index if not exists race_sessions_one_live_idx
  on public.race_sessions (room_id) where status = 'live';

-- ── telemetry_snapshots ──────────────────────────────────────────────
create table if not exists public.telemetry_snapshots (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms (id) on delete cascade,
  session_id uuid not null references public.race_sessions (id) on delete cascade,
  source text not null default 'MANUAL' check (source in ('MANUAL', 'AUTOMATIC')),
  lap int,
  total_laps int,
  position int,
  compound text check (compound in ('SOFT', 'MEDIUM', 'HARD', 'INTERMEDIATE', 'WET')),
  tyre_wear_pct numeric(5, 2) check (tyre_wear_pct between 0 and 100),
  gap_ahead_s numeric(7, 3) check (gap_ahead_s >= 0),
  gap_leader_s numeric(7, 3) check (gap_leader_s >= 0),
  recorded_at timestamptz not null default now(),
  recorded_by uuid references auth.users (id) on delete set null,
  recorded_by_role text check (recorded_by_role in ('driver', 'engineer'))
);

create index if not exists telemetry_snapshots_room_time_idx
  on public.telemetry_snapshots (room_id, recorded_at desc);
create index if not exists telemetry_snapshots_session_idx
  on public.telemetry_snapshots (session_id, recorded_at desc);

-- ── race_events ──────────────────────────────────────────────────────
create table if not exists public.race_events (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  session_id uuid references public.race_sessions (id) on delete cascade,
  type text not null check (
    type in (
      'room_created', 'member_joined', 'session_started', 'session_ended',
      'pit_requested', 'pit_stop_recorded', 'pit_status_changed',
      'compound_changed', 'radio_sent', 'strategy_logged'
    )
  ),
  actor_role text not null check (actor_role in ('driver', 'engineer', 'system')),
  message text not null check (char_length(message) between 1 and 400),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists race_events_room_time_idx on public.race_events (room_id, created_at desc);

-- ── radio_messages ───────────────────────────────────────────────────
create table if not exists public.radio_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  session_id uuid references public.race_sessions (id) on delete set null,
  sender_id uuid references auth.users (id) on delete set null default auth.uid(),
  sender_role text not null check (sender_role in ('driver', 'engineer')),
  preset text check (
    preset in ('PUSH', 'MANAGE_TYRES', 'BOX_THIS_LAP', 'STAY_OUT', 'DEFEND', 'ATTACK', 'SAVE_TYRES')
  ),
  body text not null check (char_length(body) between 1 and 400),
  created_at timestamptz not null default now()
);

create index if not exists radio_messages_room_time_idx on public.radio_messages (room_id, created_at desc);

-- ── strategy_recommendations ─────────────────────────────────────────
create table if not exists public.strategy_recommendations (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  session_id uuid references public.race_sessions (id) on delete set null,
  author_id uuid references auth.users (id) on delete set null default auth.uid(),
  author_role text not null check (author_role in ('driver', 'engineer')),
  action text not null check (
    action in ('PIT_NOW', 'STAY_OUT', 'EXTEND_STINT', 'SAVE_TYRES', 'ATTACK')
  ),
  note text not null default '' check (char_length(note) <= 400),
  status text not null default 'open' check (status in ('open', 'acknowledged')),
  created_at timestamptz not null default now()
);

create index if not exists strategy_recommendations_room_time_idx
  on public.strategy_recommendations (room_id, created_at desc);

-- ── membership helpers (SECURITY DEFINER to avoid recursive RLS) ─────
create or replace function public.is_room_member(p_room_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.rooms r
    where r.id = p_room_id
      and (r.driver_id = auth.uid() or r.engineer_id = auth.uid())
  );
$$;

create or replace function public.is_room_driver(p_room_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.rooms r where r.id = p_room_id and r.driver_id = auth.uid()
  );
$$;

revoke all on function public.is_room_member(uuid) from public;
revoke all on function public.is_room_driver(uuid) from public;
grant execute on function public.is_room_member(uuid) to authenticated;
grant execute on function public.is_room_driver(uuid) to authenticated;

-- ── row level security ───────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.race_sessions enable row level security;
alter table public.telemetry_snapshots enable row level security;
alter table public.race_events enable row level security;
alter table public.radio_messages enable row level security;
alter table public.strategy_recommendations enable row level security;

-- profiles: a user sees and edits only their own row
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = auth.uid());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated with check (id = auth.uid());

-- rooms: members only. Creation goes through create_room().
drop policy if exists rooms_select_member on public.rooms;
create policy rooms_select_member on public.rooms
  for select to authenticated using (public.is_room_member(id));

drop policy if exists rooms_update_driver on public.rooms;
create policy rooms_update_driver on public.rooms
  for update to authenticated
  using (public.is_room_driver(id))
  with check (public.is_room_driver(id));

-- room_members: members can read the roster, a user can only write their own seat
drop policy if exists room_members_select_member on public.room_members;
create policy room_members_select_member on public.room_members
  for select to authenticated using (public.is_room_member(room_id));

drop policy if exists room_members_insert_self on public.room_members;
create policy room_members_insert_self on public.room_members
  for insert to authenticated
  with check (user_id = auth.uid() and public.is_room_member(room_id));

drop policy if exists room_members_update_self on public.room_members;
create policy room_members_update_self on public.room_members
  for update to authenticated
  using (user_id = auth.uid() and public.is_room_member(room_id))
  with check (user_id = auth.uid());

-- race_sessions: members read, driver writes
drop policy if exists race_sessions_select_member on public.race_sessions;
create policy race_sessions_select_member on public.race_sessions
  for select to authenticated using (public.is_room_member(room_id));

drop policy if exists race_sessions_insert_driver on public.race_sessions;
create policy race_sessions_insert_driver on public.race_sessions
  for insert to authenticated
  with check (public.is_room_driver(room_id) and status = 'live');

drop policy if exists race_sessions_update_driver on public.race_sessions;
create policy race_sessions_update_driver on public.race_sessions
  for update to authenticated
  using (public.is_room_driver(room_id))
  with check (public.is_room_driver(room_id));

-- telemetry_snapshots: members read, driver inserts MANUAL frames only
drop policy if exists telemetry_select_member on public.telemetry_snapshots;
create policy telemetry_select_member on public.telemetry_snapshots
  for select to authenticated using (public.is_room_member(room_id));

drop policy if exists telemetry_insert_driver on public.telemetry_snapshots;
create policy telemetry_insert_driver on public.telemetry_snapshots
  for insert to authenticated
  with check (public.is_room_driver(room_id) and source = 'MANUAL');

-- race_events: members read and append (both roles act on the session)
drop policy if exists race_events_select_member on public.race_events;
create policy race_events_select_member on public.race_events
  for select to authenticated using (public.is_room_member(room_id));

drop policy if exists race_events_insert_member on public.race_events;
create policy race_events_insert_member on public.race_events
  for insert to authenticated
  with check (public.is_room_member(room_id) and actor_role in ('driver', 'engineer'));

-- radio: members read, both seats transmit
drop policy if exists radio_select_member on public.radio_messages;
create policy radio_select_member on public.radio_messages
  for select to authenticated using (public.is_room_member(room_id));

drop policy if exists radio_insert_member on public.radio_messages;
create policy radio_insert_member on public.radio_messages
  for insert to authenticated
  with check (public.is_room_member(room_id) and sender_id = auth.uid());

-- strategy: members read, both seats log
drop policy if exists strategy_select_member on public.strategy_recommendations;
create policy strategy_select_member on public.strategy_recommendations
  for select to authenticated using (public.is_room_member(room_id));

drop policy if exists strategy_insert_member on public.strategy_recommendations;
create policy strategy_insert_member on public.strategy_recommendations
  for insert to authenticated
  with check (public.is_room_member(room_id) and author_id = auth.uid());

-- ── server-side room creation / joining ──────────────────────────────
create or replace function public.create_room()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_room public.rooms;
  v_attempt int := 0;
  v_char text;
  i int;
begin
  if v_uid is null then
    raise exception 'Sign in is required.' using errcode = '28000';
  end if;

  -- a driver keeps one active room; older rooms are closed, history is kept
  update public.rooms
     set status = 'closed', ended_at = now()
   where driver_id = v_uid and status <> 'closed';

  loop
    v_attempt := v_attempt + 1;
    if v_attempt > 40 then
      raise exception 'Could not allocate a room code. Try again.' using errcode = '55000';
    end if;
    v_code := '';
    for i in 1..6 loop
      v_char := substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1);
      v_code := v_code || v_char;
    end loop;
    exit when not exists (select 1 from public.rooms where code = v_code);
  end loop;

  insert into public.rooms (code, driver_id, status)
  values (v_code, v_uid, 'open')
  returning * into v_room;

  insert into public.room_members (room_id, user_id, role)
  values (v_room.id, v_uid, 'driver');

  insert into public.race_events (room_id, type, actor_role, message)
  values (v_room.id, 'room_created', 'driver', 'Room created. Waiting for the engineer to link.');

  return jsonb_build_object('room_id', v_room.id, 'code', v_room.code, 'role', 'driver');
end;
$$;

create or replace function public.join_room(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_room public.rooms;
begin
  if v_uid is null then
    raise exception 'Sign in is required.' using errcode = '28000';
  end if;

  if length(v_code) <> 6 then
    raise exception 'Room code must be 6 characters.' using errcode = '22023';
  end if;

  select * into v_room from public.rooms where code = v_code for update;

  if not found then
    raise exception 'No room with that code.' using errcode = 'P0002';
  end if;

  -- the driver re-opening the same code is idempotent
  if v_room.driver_id = v_uid then
    insert into public.room_members (room_id, user_id, role)
    values (v_room.id, v_uid, 'driver')
    on conflict (room_id, user_id) do nothing;
    return jsonb_build_object('room_id', v_room.id, 'code', v_room.code, 'role', 'driver');
  end if;

  if v_room.status = 'closed' then
    raise exception 'This room is closed.' using errcode = '55000';
  end if;

  if v_room.engineer_id is not null then
    if v_room.engineer_id = v_uid then
      return jsonb_build_object('room_id', v_room.id, 'code', v_room.code, 'role', 'engineer');
    end if;
    raise exception 'This room already has an engineer.' using errcode = '23505';
  end if;

  update public.rooms set engineer_id = v_uid where id = v_room.id;

  insert into public.room_members (room_id, user_id, role)
  values (v_room.id, v_uid, 'engineer')
  on conflict (room_id, user_id) do nothing;

  insert into public.race_events (room_id, type, actor_role, message)
  values (v_room.id, 'member_joined', 'engineer', 'Engineer linked to the room.');

  return jsonb_build_object('room_id', v_room.id, 'code', v_room.code, 'role', 'engineer');
end;
$$;

revoke all on function public.create_room() from public;
revoke all on function public.join_room(text) from public;
grant execute on function public.create_room() to authenticated;
grant execute on function public.join_room(text) to authenticated;

-- ── timestamps ───────────────────────────────────────────────────────
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists race_sessions_touch on public.race_sessions;
create trigger race_sessions_touch
  before update on public.race_sessions
  for each row execute function public.touch_updated_at();

-- ── new auth user → profile row ──────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
