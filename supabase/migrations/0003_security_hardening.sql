-- ─────────────────────────────────────────────────────────────────────
-- MONOPOSTO PIT WALL — Milestone 1.1 security hardening
--
-- Apply AFTER 0001_init.sql and 0002_realtime.sql. This file only changes
-- privileges, policies and adds one function; it does not rewrite tables,
-- so it is safe to run on a database that already holds data.
--
-- Run order:
--   supabase db push            (all pending migrations, in order)
--   or paste this file into the Supabase SQL editor and run once.
--
-- The whole file is transactional-safe: it uses IF EXISTS / OR REPLACE and
-- can be re-run without error.
-- ─────────────────────────────────────────────────────────────────────

-- ── 1. seat helper for the engineer ──────────────────────────────────
create or replace function public.is_room_engineer(p_room_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.rooms r where r.id = p_room_id and r.engineer_id = auth.uid()
  );
$$;

revoke all on function public.is_room_engineer(uuid) from public;
grant execute on function public.is_room_engineer(uuid) to authenticated;

-- ── 2. room_members: no client writes at all ─────────────────────────
-- FIX (V1): `room_members_update_self` let any member rewrite their own
-- membership row. The role column was only protected by the unique index,
-- so seat escalation was one policy mistake away. The client only ever
-- SELECTs this table; both seats are written by join_room()/create_room(),
-- which run as SECURITY DEFINER. The update policy is removed and client
-- write privileges are revoked, so a future policy cannot re-open it.
drop policy if exists room_members_update_self on public.room_members;
drop policy if exists room_members_insert_self on public.room_members;

create policy room_members_insert_self on public.room_members
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and (
      (role = 'driver' and public.is_room_driver(room_id))
      or (role = 'engineer' and public.is_room_engineer(room_id))
    )
  );

revoke insert, update, delete on public.room_members from anon, authenticated;
grant select on public.room_members to authenticated;

-- ── 3. rooms: driver may only change lifecycle columns ───────────────
-- FIX (V2): `rooms_update_driver` restricted rows, not columns. A driver
-- could rewrite `code` (stealing/closing a realtime topic) or `engineer_id`
-- (handing the second seat to any uuid). RLS cannot restrict columns, so
-- the UPDATE privilege is cut down to the two columns the app uses.
-- Seat assignment now only happens inside join_room().
revoke insert, update, delete on public.rooms from anon, authenticated;
grant update (status, ended_at) on public.rooms to authenticated;
grant select on public.rooms to authenticated;

-- ── 4. race_sessions: no client inserts of foreign telemetry ─────────
-- Telemetry stays driver-only, MANUAL-only, and the source label cannot be
-- flipped to AUTOMATIC by a client update.
drop policy if exists race_sessions_insert_driver on public.race_sessions;
create policy race_sessions_insert_driver on public.race_sessions
  for insert to authenticated
  with check (
    public.is_room_driver(room_id)
    and status = 'live'
    and telemetry_source = 'MANUAL'
    and created_by = auth.uid()
  );

drop policy if exists race_sessions_update_driver on public.race_sessions;
create policy race_sessions_update_driver on public.race_sessions
  for update to authenticated
  using (public.is_room_driver(room_id))
  with check (public.is_room_driver(room_id) and telemetry_source = 'MANUAL');

revoke delete on public.race_sessions from anon, authenticated;

-- ── 5. telemetry_snapshots: driver only, MANUAL only ─────────────────
drop policy if exists telemetry_insert_driver on public.telemetry_snapshots;
create policy telemetry_insert_driver on public.telemetry_snapshots
  for insert to authenticated
  with check (
    public.is_room_driver(room_id)
    and source = 'MANUAL'
    and recorded_by = auth.uid()
    and (recorded_by_role is null or recorded_by_role = 'driver')
  );

revoke update, delete on public.telemetry_snapshots from anon, authenticated;

-- ── 6. event / radio / strategy rows must carry the real role ────────
-- FIX (V3): these tables accepted any member with an arbitrary role label,
-- so an engineer could post as the driver in the shared log.
drop policy if exists race_events_insert_member on public.race_events;
create policy race_events_insert_member on public.race_events
  for insert to authenticated
  with check (
    public.is_room_member(room_id)
    and actor_role = case when public.is_room_driver(room_id) then 'driver' else 'engineer' end
  );

drop policy if exists radio_insert_member on public.radio_messages;
create policy radio_insert_member on public.radio_messages
  for insert to authenticated
  with check (
    public.is_room_member(room_id)
    and sender_id = auth.uid()
    and sender_role = case when public.is_room_driver(room_id) then 'driver' else 'engineer' end
  );

drop policy if exists strategy_insert_member on public.strategy_recommendations;
create policy strategy_insert_member on public.strategy_recommendations
  for insert to authenticated
  with check (
    public.is_room_member(room_id)
    and author_id = auth.uid()
    and author_role = case when public.is_room_driver(room_id) then 'driver' else 'engineer' end
  );

revoke update, delete on public.race_events from anon, authenticated;
revoke update, delete on public.radio_messages from anon, authenticated;
revoke update, delete on public.strategy_recommendations from anon, authenticated;

-- ── 7. pit control through one checked function ──────────────────────
-- The app used to write `pit_status` straight into race_sessions, which the
-- driver-only update policy silently rejected (0 rows, no error). This
-- function applies the change, logs the event with a server-derived role,
-- and adds the PIT_NOW strategy row, in one transaction.
create or replace function public.set_pit_status(
  p_room_id uuid,
  p_status text,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_session public.race_sessions;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_type text;
  v_message text;
begin
  if v_uid is null then
    raise exception 'Sign in is required.' using errcode = '28000';
  end if;

  if p_status not in ('none', 'requested', 'in_pit', 'done') then
    raise exception 'Unknown pit status.' using errcode = '22023';
  end if;

  -- Only the driver seat may drive the car's pit state. The role is read
  -- from the rooms row, never from the request.
  if not public.is_room_driver(p_room_id) then
    raise exception 'Only the driver can change pit status.' using errcode = '42501';
  end if;

  select * into v_session
    from public.race_sessions
   where room_id = p_room_id and status = 'live'
   for update;

  if not found then
    raise exception 'No live session.' using errcode = '55000';
  end if;

  update public.race_sessions
     set pit_status = p_status
   where id = v_session.id;

  if p_status = 'requested' then
    insert into public.strategy_recommendations
      (room_id, session_id, author_id, author_role, action, note, status)
    values
      (p_room_id, v_session.id, v_uid, 'driver', 'PIT_NOW',
       coalesce(v_note, 'Pit request sent from the car.'), 'open');
    v_type := 'pit_requested';
    v_message := case when v_note is null then 'Pit requested from the car.'
                      else 'Pit requested: ' || v_note end;
  elsif p_status = 'done' then
    v_type := 'pit_stop_recorded';
    v_message := 'Pit stop recorded on lap ' || coalesce(v_session.lap::text, 'N/A') || '.'
                 || case when v_note is null then '' else ' ' || v_note end;
  else
    v_type := 'pit_status_changed';
    v_message := 'Pit status set to ' || upper(p_status) || '.';
  end if;

  insert into public.race_events (room_id, session_id, type, actor_role, message)
  values (p_room_id, v_session.id, v_type, 'driver', v_message);

  return jsonb_build_object('session_id', v_session.id, 'pit_status', p_status);
end;
$$;

revoke all on function public.set_pit_status(uuid, text, text) from public;
grant execute on function public.set_pit_status(uuid, text, text) to authenticated;

-- ── 8. realtime: no traffic in a closed room ─────────────────────────
-- Keeps the private-channel check, and stops a client from broadcasting in
-- a room the driver already abandoned by creating a new one.
drop policy if exists "pit wall members write room topic" on realtime.messages;
create policy "pit wall members write room topic"
  on realtime.messages
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.rooms r
      where realtime.topic() = 'room:' || r.code
        and (r.driver_id = auth.uid() or r.engineer_id = auth.uid())
        and r.status <> 'closed'
    )
  );
