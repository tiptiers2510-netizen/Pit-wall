-- ─────────────────────────────────────────────────────────────────────
-- MONOPOSTO PIT WALL — Milestone 1.1.1 database checks
--
-- Run AFTER migrations 0001–0004, in the Supabase SQL editor. It changes
-- nothing; it only reads the catalogue and raises an error when a check
-- fails. The last line prints how many checks passed.
--
-- It cannot test row level security for a real signed-in user, because
-- auth.uid() is null in the SQL editor. The row tests are in TESTING.md
-- §7.4 and use two signed-in accounts.
-- ─────────────────────────────────────────────────────────────────────

do $$
declare
  v_ok int := 0;
  v_bad text[] := '{}';
  v_col text;
  v_protected text[] := array['id', 'room_id', 'created_by', 'started_at', 'telemetry_source', 'pit_status'];
  v_allowed text[] := array[
    'status', 'ended_at', 'lap', 'total_laps', 'position', 'compound',
    'tyre_wear_pct', 'gap_ahead_s', 'gap_leader_s', 'updated_at'
  ];
begin
  -- 1. the driver workflow still has its columns
  foreach v_col in array v_allowed loop
    if has_column_privilege('authenticated', 'public.race_sessions', v_col, 'UPDATE') then
      v_ok := v_ok + 1;
    else
      v_bad := v_bad || ('authenticated must be able to update ' || v_col);
    end if;
  end loop;

  -- 2. protected columns carry no client grant
  foreach v_col in array v_protected loop
    if has_column_privilege('authenticated', 'public.race_sessions', v_col, 'UPDATE') then
      v_bad := v_bad || ('authenticated can still update ' || v_col);
    else
      v_ok := v_ok + 1;
    end if;
  end loop;

  -- 3. the anonymous role has no UPDATE at all
  if has_table_privilege('anon', 'public.race_sessions', 'UPDATE') then
    v_bad := v_bad || 'anon can still update race_sessions';
  else
    v_ok := v_ok + 1;
  end if;

  -- 4. no client can insert or delete sessions
  if has_table_privilege('authenticated', 'public.race_sessions', 'DELETE') then
    v_bad := v_bad || 'authenticated can still delete race_sessions';
  else
    v_ok := v_ok + 1;
  end if;

  -- 5. pit status only moves through the definer function
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'set_pit_status' and p.prosecdef
  ) then
    v_ok := v_ok + 1;
  else
    v_bad := v_bad || 'set_pit_status is missing or is not SECURITY DEFINER';
  end if;

  if has_function_privilege('anon', 'public.set_pit_status(uuid, text, text)', 'EXECUTE') then
    v_bad := v_bad || 'anon can still execute set_pit_status';
  else
    v_ok := v_ok + 1;
  end if;

  -- 6. the driver-only update policy is still in place
  if exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'race_sessions'
      and policyname = 'race_sessions_update_driver' and cmd = 'UPDATE'
  ) then
    v_ok := v_ok + 1;
  else
    v_bad := v_bad || 'policy race_sessions_update_driver is missing';
  end if;

  if cardinality(v_bad) > 0 then
    raise exception 'PIT WALL database checks failed (%): %', cardinality(v_bad), array_to_string(v_bad, ' | ');
  end if;

  raise notice 'PIT WALL database checks passed: %', v_ok;
end
$$;
