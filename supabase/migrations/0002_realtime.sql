-- ─────────────────────────────────────────────────────────────────────
-- MONOPOSTO PIT WALL — Realtime publication and private channel policy
--
-- The app subscribes to private channels named `room:<CODE>`. Realtime
-- Authorization checks these policies on realtime.messages, so a user can
-- only subscribe to the channel of a room they belong to.
-- ─────────────────────────────────────────────────────────────────────

do $$
declare
  v_table text;
  v_tables text[] := array[
    'rooms',
    'room_members',
    'race_sessions',
    'telemetry_snapshots',
    'race_events',
    'radio_messages',
    'strategy_recommendations'
  ];
begin
  foreach v_table in array v_tables loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = v_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    end if;
  end loop;
end;
$$;

-- Replication identity: updates to race_sessions must carry the full row so
-- the pit wall can react to telemetry changes.
alter table public.race_sessions replica identity full;
alter table public.rooms replica identity full;

do $$
begin
  alter table realtime.messages enable row level security;
exception
  when insufficient_privilege then
    raise notice 'Skipping realtime.messages RLS toggle (already managed by Supabase).';
end;
$$;

drop policy if exists "pit wall members read room topic" on realtime.messages;
create policy "pit wall members read room topic"
  on realtime.messages
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.rooms r
      where realtime.topic() = 'room:' || r.code
        and (r.driver_id = auth.uid() or r.engineer_id = auth.uid())
    )
  );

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
    )
  );
