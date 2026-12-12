-- ─────────────────────────────────────────────────────────────────────
-- MONOPOSTO PIT WALL — Milestone 1.1.1 correction
-- race_sessions: column-level update privileges
--
-- Apply AFTER 0001_init.sql, 0002_realtime.sql and 0003_security_hardening.sql.
-- This file only changes privileges; it does not rewrite tables or rows, so
-- it is safe to run on a database that already holds data.
--
-- Run order:
--   supabase db push            (all pending migrations, in order)
--   or paste this file into the Supabase SQL editor and run once.
--
-- The file is idempotent: REVOKE and GRANT can be re-run without error.
-- ─────────────────────────────────────────────────────────────────────

-- ── why ──────────────────────────────────────────────────────────────
-- 0003 cut `rooms` updates down to (status, ended_at) but left
-- `race_sessions` with a table-wide UPDATE grant. RLS chooses the rows, not
-- the columns, so a driver could still rewrite `room_id`, `id`,
-- `created_by`, `started_at` or `telemetry_source` with one PATCH.
--
-- The checks below run in this order:
--   1. drop the table-wide UPDATE grant for `anon` and `authenticated`
--   2. grant UPDATE only on the columns the driver workflow really writes
--   3. pit_status gets no grant at all: it changes only through
--      public.set_pit_status(), which is SECURITY DEFINER
--
-- `id`, `room_id`, `created_by`, `started_at` and `telemetry_source` stay
-- unwritable for every client, so a tampered row cannot move to another
-- room, change owner, backdate its start, or claim AUTOMATIC telemetry.

revoke update on public.race_sessions from anon, authenticated;

-- Telemetry and lifecycle columns used by lib/clients/supabase.ts.
-- updated_at is written by the client on each telemetry frame.
grant update (
  status,
  ended_at,
  lap,
  total_laps,
  position,
  compound,
  tyre_wear_pct,
  gap_ahead_s,
  gap_leader_s,
  updated_at
) on public.race_sessions to authenticated;

-- Defensive: if an older grant ever added these columns, take them back.
revoke update (
  id,
  room_id,
  created_by,
  started_at,
  telemetry_source,
  pit_status
) on public.race_sessions from anon, authenticated;

-- Reading stays as in 0001 (members only, through race_sessions_select_member).
grant select on public.race_sessions to authenticated;

-- ── what still works ─────────────────────────────────────────────────
-- start_session      insert row (granted in 0001, policy in 0003)
-- telemetry          update lap/total_laps/position/compound/wear/gaps/updated_at
-- end_session        update status/ended_at
-- pit control        rpc set_pit_status -> pit_status (no client grant)
--
-- ── RLS and privileges together ──────────────────────────────────────
-- A write needs both halves:
--   privilege  column must be in the grant list above
--   policy     race_sessions_update_driver: USING and WITH CHECK both call
--              is_room_driver(room_id), and the check also pins
--              telemetry_source = 'MANUAL'
-- Revoking the column does not change the policy, so an engineer still
-- fails on the policy (`is_room_driver` false) and a driver still fails on
-- the privilege for a protected column (SQLSTATE 42501).
