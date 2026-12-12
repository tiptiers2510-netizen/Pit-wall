# MONOPOSTO PIT WALL

**DRIVER CONNECTED. ENGINEER READY.**

A two-person driver / race engineer companion app for sim racing. The driver enters
the car's numbers on a phone; the engineer watches the same session from the pit
wall and answers on the radio. Built as an installable Progressive Web App for
Android first (360–430 px), scaling to desktop.

![Driver cockpit](docs/screenshots/driver-mobile.png)

> **Milestone 1.1 (security hardening).** A full audit of the policies and the
> Supabase client found and fixed four security defects (seat escalation, room
> hijack through a driver update, spoofed actor roles in the shared log, and a
> pit control that failed silently for the driver). Details, migration and the
> remaining steps are in [§10](#10-milestone-11--security-audit) and
> [§11](#11-testing-with-two-android-phones).

---

## 1. What is in Milestone 1

### Implemented and working

| Area | Detail |
| --- | --- |
| Room system | Server-generated six-character code, one driver seat + one engineer seat, server-side validation, duplicate and overflow joins rejected, seat token / RLS enforcement |
| Driver dashboard | Lap, position, compound, wear slider, gaps, total laps, pit status, pit request, pit stop record, session start/end. Tap-first controls, no keyboard needed for the common path |
| Engineer dashboard | Driver presence, live telemetry, latest telemetry timestamp, tyre wear + wear history + compound change log, pit requests, strategy log, radio |
| Radio | Seven standard calls (PUSH, MANAGE TYRES, BOX THIS LAP, STAY OUT, DEFEND, ATTACK, SAVE TYRES) plus custom text, delivered immediately |
| Realtime | Supabase Realtime (Postgres changes + presence) in Supabase mode; server-sent events in local dev mode. No polling. Automatic reconnect and subscription cleanup |
| Persistence | Sessions, every telemetry snapshot (with `source` and timestamp), events, radio and strategy rows kept per session, so past races remain retrievable |
| PWA | Web manifest, generated icons, service-worker app shell, offline shell fallback, connection indicators |
| Modes | Real Supabase backend, or a clearly labelled **LOCAL DEV MODE** when no credentials exist |
| Data integrity | Every telemetry frame is stamped `MANUAL` + timestamp. No value is calculated, estimated or invented. Missing values show `N/A`. Automatic telemetry is structurally impossible in this milestone (`getTelemetryProvider()` returns `null`) |

### Planned, not built

- Automatic telemetry (game bridge / API). The provider interface exists in
  [`lib/telemetry/provider.ts`](lib/telemetry/provider.ts) and returns `null` on purpose.
- Two-way WebRTC voice with push-to-talk. Use Discord for now.
- Screen sharing (platform dependent).
- In-app history browser for past sessions (the data is stored; there is no screen yet).
- Acknowledgement flow for strategy calls, third participant (observer), cloud recording.

---

## 2. Stack

- Next.js 15 (App Router) + React 19 + TypeScript strict (`noUncheckedIndexedAccess` on)
- Tailwind CSS 3.4 with a small, shared primitive layer (`components/ui.tsx`)
- Supabase: PostgreSQL, Auth (email magic link), Realtime (private channels + presence)
- PWA: `public/manifest.webmanifest`, `public/sw.js`

No extra runtime dependencies beyond `@supabase/supabase-js`.

### Layout

```
app/
  page.tsx                 landing
  driver/                  driver cockpit
  engineer/                pit wall
  race/                    live session view (both seats)
  room/create|join/        room lifecycle
  settings/                backend, integrity, device state
  signin/                  Supabase magic link
  api/local/rooms/...      LOCAL DEV MODE backend (create, join, state, actions, SSE)
components/                design system + feature panels
lib/
  domain/                  types, formatting, presets (framework free)
  clients/                 local + supabase clients, shared hook
  local/                   in-memory store, request handlers
  telemetry/provider.ts    seam for a future verified automatic feed
  supabase/browser.ts      anon-key browser client
supabase/migrations/       SQL schema, RLS, RPCs, realtime policy
scripts/                   icon generator, smoke test
docs/screenshots/          captured from the running app
```

---

## 3. Environment

Copy `.env.example` to `.env.local`.

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

- **Both empty** → LOCAL DEV MODE. A yellow ribbon says so on every screen. Rooms live
  in the Node process memory, served over `/api/local/*`, and are pushed to clients with
  server-sent events. Two tabs on one server instance is the supported case.
- **Both filled** → Supabase mode. Auth, RLS and Realtime are used. The anon key only;
  the service-role key must never be used in this app.

Mode selection happens at build/start time in [`lib/config.ts`](lib/config.ts).

---

## 4. Local development

```bash
npm install
npm run dev            # http://localhost:3000
```

Working flow without credentials:

1. Open `/room/create`, press **CREATE PRIVATE ROOM**. Note the code.
2. Open `/room/join?code=<CODE>` in a second tab and press **JOIN ROOM**.
3. The driver presses **START RACE**; both dashboards update live.
4. Change lap/tyre/wear on the driver tab; the engineer tab follows instantly.
5. Send a radio call from the engineer tab; it appears on the driver tab at once.

Checks:

```bash
npm run typecheck      # tsc --noEmit
npm run lint           # next lint
npm run build          # production build
BASE=http://127.0.0.1:3000 node scripts/smoke-test.mjs   # 56 server-side assertions
```

`npm run icons` regenerates the PWA icon set (no image tooling needed).

---

## 5. Supabase setup

1. Create a project at [supabase.com](https://supabase.com) (free tier is enough).
2. Run the migrations, in order, in the SQL editor (or with the Supabase CLI:
   `supabase link` then `supabase db push`):
   - `supabase/migrations/0001_init.sql` — tables, constraints, indexes, RLS, RPCs, triggers
   - `supabase/migrations/0002_realtime.sql` — publication and private channel policy
   - `supabase/migrations/0003_security_hardening.sql` — **required** for Milestone 1.1:
     removes the membership update path, limits the driver's `rooms` update to two
     columns, pins actor roles, and adds the `set_pit_status()` function
3. **Authentication → Providers → Email**: keep email enabled. For quick testing you can
   also enable *Anonymous sign-ins*, but the app's supported path is the magic link on
   `/signin`.
4. **Authentication → URL Configuration**: add your site URL and
   `https://<your-domain>/room/join` as a redirect URL.
5. **Project Settings → API**: copy the project URL and the `anon` key into
   `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
6. Restart the app. The ribbon turns green and reads `SUPABASE BACKEND`.

### Security model

| Object | Rule |
| --- | --- |
| `rooms` | Read only by the two seat holders. Created only through the `create_room()` RPC (SECURITY DEFINER). The driver's `UPDATE` privilege is limited to the columns `status` and `ended_at`, so `code`, `driver_id` and `engineer_id` cannot be changed by a client. `INSERT`/`DELETE` are revoked |
| `room_members` | Unique `(room_id, role)` — exactly one driver and one engineer. **No client writes at all**: `INSERT`/`UPDATE`/`DELETE` are revoked and both seats are written only inside `create_room()` / `join_room()`. A seat can never be changed or reassigned |
| `race_sessions` | Members read; only the driver inserts/updates. Inserts and updates must keep `telemetry_source = 'MANUAL'`. A partial unique index allows one live session per room. Pit state changes go through `set_pit_status()` |
| `telemetry_snapshots` | Members read; only the driver inserts, only with `source = 'MANUAL'`, `recorded_by = auth.uid()` and role `driver`. `UPDATE`/`DELETE` revoked |
| `radio_messages`, `strategy_recommendations`, `race_events` | Members read; inserts must reference a room the caller belongs to, carry the caller's id, **and** carry the role the database derives from the `rooms` row — a client cannot post as the other seat. `UPDATE`/`DELETE` revoked |
| `profiles` | Own row only |
| Realtime | Private channels named `room:<CODE>`; `realtime.messages` policies check membership of that code, so a valid code alone does not grant a subscription. Writes are rejected in a `closed` room |

`join_room(p_code)` is the only way to take the second seat. It locks the room row,
normalises the code, rejects unknown codes and a full room, and is idempotent for
the same user. The room code is always generated on the server.

---

## 6. Deployment

Vercel (or any Node host) works for the Supabase mode:

1. Push the repository and import it.
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to the project
   environment variables (Production and Preview).
3. Deploy. `npm run build` is the build command.
4. Add the deployed URL to Supabase Auth → URL Configuration (site URL and redirect URLs).
5. Open the site on Android Chrome → menu → **Install app**.

LOCAL DEV MODE is for a single Node process: do **not** deploy it to a multi-instance
or serverless host, because the in-memory store and the SSE streams are per process.

---

## 7. Data integrity policy

- No telemetry value is ever simulated, interpolated or inferred.
- Every stored frame carries `source` (`MANUAL` / `AUTOMATIC`) and `recorded_at`.
- In Milestone 1 the only possible source is `MANUAL`; the UI labels it on every screen
  and in every snapshot row.
- Unknown values render as `N/A`, never as `0`.
- The application does not read the game screen or memory.
- `getTelemetryProvider()` returns `null`. When a verified provider is added, it becomes
  the only code path allowed to emit `AUTOMATIC`.

---

## 8. Known limitations

- **Supabase path is code-complete but not executed against a live project** — no
  credentials were available in the build environment. The policies, RPCs and realtime
  client were reviewed and tightened, but every Supabase claim in this file is unverified
  by execution. See `TESTING.md` §5.
- Local dev mode is single-process and volatile: restart wipes rooms.
- One room per browser (seats are stored in `localStorage`); release the seat from
  Settings or the dashboard to switch.
- No historical race browser yet (data is stored per session).
- No voice; use Discord. No screen sharing.
- Presence is driven by the realtime channel, so "offline" means "not connected",
  not "app closed" on a device that is asleep.
- Offline support covers the application shell only; live telemetry needs a connection.
- The PWA was validated through the manifest and service-worker responses plus a
  production build; installation was not tried on a physical Android device here.

---

## 9. Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm run start` | Production build / server |
| `npm run typecheck` | TypeScript strict check |
| `npm run lint` | ESLint (next/core-web-vitals) |
| `npm run icons` | Regenerate PWA icons |
| `node scripts/smoke-test.mjs` | Server-side integration test (needs a running server) |

---

## 10. Milestone 1.1 — security audit

### Findings and fixes

| # | Finding | Where | Fix |
| --- | --- | --- | --- |
| V1 | `room_members_update_self` let a member update their own membership row. Only the unique `(room_id, role)` index stopped a role change, so seat escalation depended on a side effect. The client never writes this table; both seats come from the `create_room()` / `join_room()` RPCs | `0001_init.sql` | Policy dropped. `INSERT`/`UPDATE`/`DELETE` on `room_members` revoked from `anon`/`authenticated`; only `SELECT` remains. A replacement insert policy also requires the role to match the seat in `rooms` |
| V2 | `rooms_update_driver` limited rows, not columns, so the driver could rewrite `code` (moving the private realtime topic) or `engineer_id` (giving the engineer seat to any uuid) | `0001_init.sql` | `UPDATE` on `rooms` revoked, then granted on `status` and `ended_at` only. Seat assignment is only possible inside `join_room()`. `INSERT`/`DELETE` revoked |
| V3 | `race_events`, `radio_messages` and `strategy_recommendations` accepted any member with any `actor_role` / `sender_role` / `author_role`, so an engineer could post as the driver in the shared log | `0001_init.sql` | Insert policies now require the role the database derives from the `rooms` row. `UPDATE`/`DELETE` revoked on all three tables |
| V4 | Pit control wrote `pit_status` straight into `race_sessions`, which the driver-only update policy silently rejected (0 rows, no error). The UI reported success and nothing changed | `lib/clients/supabase.ts` | New `set_pit_status(p_room_id, p_status, p_note)` function: membership and live-session check, driver-only, one transaction that sets the status, logs the event with a server-derived role and writes the `PIT_NOW` strategy row. The client now calls it and surfaces any error |

Smaller items included in the same migration: `race_sessions` inserts/updates must keep
`telemetry_source = 'MANUAL'` and `created_by = auth.uid()`; telemetry snapshots must be
inserted by the driver with `recorded_by = auth.uid()`; realtime writes are rejected in a
`closed` room.

Verified good, unchanged: only members read a room; only the driver writes telemetry;
`create_room()` / `join_room()` are `SECURITY DEFINER` with `set search_path = public` and
`EXECUTE` granted only to `authenticated`; `join_room()` locks the room row so the second
seat is atomic and a third caller is rejected; room codes are generated on the server and
a code alone grants nothing without an authenticated seat; the browser client uses the
anon key only — no service-role key exists in the repository.

### Database migration

`supabase/migrations/0003_security_hardening.sql` is additive and idempotent. It only
changes privileges, policies and one function, so it is safe on a database that already
holds rooms and history. Apply it after 0001 and 0002:

```bash
supabase db push                       # runs 0003 if it is the new pending file
# or paste the file into the Supabase SQL editor and run it once
```

Do not edit 0001/0002 after they have been applied. If you installed the schema by hand
before 1.1, run 0003 on its own and check the result:

```sql
select polname from pg_policy where polrelid = 'public.room_members'::regclass;
-- expect room_members_select_member and room_members_insert_self only
select privilege_type, column_name
  from information_schema.column_privileges
 where table_name = 'rooms' and grantee = 'authenticated' and privilege_type = 'UPDATE';
-- expect status and ended_at only
```

### Realtime changes

- Status is now reported as four honest states: `CONNECTED`, `CONNECTING`,
  `RECONNECTING`, `DISCONNECTED` (`ACCESS DENIED` for an auth failure).
- The device link is checked too: a phone with no network shows `DISCONNECTED` at once.
- `CHANNEL_ERROR` / `TIMED_OUT` show `RECONNECTING` (Supabase Realtime retries the join)
  instead of a permanent loss.
- After a re-join the room is reloaded, so a change that happened while the socket was
  down is not lost, and the screen never shows old values as live.
- A refreshed access token is pushed to Realtime, so a private channel is not rejected
  after the first hour.
- One channel per client: a second subscribe cannot create a duplicate subscription, and
  `removeChannel` runs on unmount.

### 1.1.1 correction — `race_sessions` columns and write checks

Two issues remained after 1.1.

**1. `race_sessions` had a table-wide UPDATE grant.** `0003` cut `rooms` down to
`(status, ended_at)` but left `race_sessions` open, so a driver could still rewrite
`room_id`, `id`, `created_by`, `started_at` or `telemetry_source` with one PATCH.
`0004_race_sessions_columns.sql` revokes `UPDATE` from `anon` and `authenticated`, then
grants only the columns the driver workflow writes:

`status`, `ended_at`, `lap`, `total_laps`, `position`, `compound`, `tyre_wear_pct`,
`gap_ahead_s`, `gap_leader_s`, `updated_at`.

`id`, `room_id`, `created_by`, `started_at` and `telemetry_source` carry no client grant,
and neither does `pit_status`: it changes only inside `set_pit_status()`, which runs as
`SECURITY DEFINER` and is driver-only.

Privilege and policy work together. An update needs the column grant **and** a row that
passes `race_sessions_update_driver` (`USING public.is_room_driver(room_id)`, `WITH CHECK`
the same plus `telemetry_source = 'MANUAL'`). An engineer still fails the policy; a driver
writing a protected column fails the privilege with SQLSTATE 42501. No column grant is
needed for the RPC, because it runs with the owner's rights.

Apply `0004` after `0003` (same steps as above; it is additive and idempotent).

**2. Unchecked database writes.** Five writes ignored their error result, so a rejected
write looked like a success: the `session_started`, `session_ended` and `compound_changed`
event inserts, the `strategy_recommendations` insert and the `strategy_logged` event
insert. All five now go through the same `throwing()` helper and read the written row back
with `.select('id').single()`. A failed write now raises an error and the UI shows it; a
missing log line can no longer be hidden by a success message.

Check it with `npm run test:writes` (source check, no database) and
`supabase/tests/race_sessions_privileges.sql` (runs in the Supabase SQL editor after the
migrations).

## 11. Testing with two Android phones

This is the target scenario. It needs Supabase mode: LOCAL DEV MODE keeps rooms in one
Node process and cannot work between two phones.

1. Deploy the app over HTTPS (Vercel is enough) with both environment variables set. A
   plain-HTTP LAN address will not work for PWA install or auth redirects.
2. Run all four migrations in the Supabase project (0001 → 0004), in order.
3. In Supabase **Authentication → URL Configuration**, set the site URL and add
   `https://<your-domain>/room/join` as a redirect URL.
4. Phone A (driver): open the site, **Install app** from the Chrome menu, open
   `/signin`, enter the driver's email, open the link on the same phone.
5. Phone B (engineer): install, sign in with a **different** email address. Two accounts
   are required; one account cannot hold both seats.
6. Phone A: `/room/create` → **CREATE PRIVATE ROOM**. The code appears on the dashboard.
7. Phone B: `/room/join`, type the six characters → **JOIN ROOM**.
8. Phone A should show `PEER CONNECTED`; phone B should show `DRIVER ON`.
9. Phone A: **START RACE**, then change lap, tyre, wear or a gap. Phone B updates without
   a refresh; the timestamp under the telemetry grid changes.
10. Phone B: send a radio preset. Phone A shows it immediately. Send a strategy call and
    check it appears in the driver's race log.
11. Turn Wi-Fi and mobile data off on phone B. The badge reads `DISCONNECTED` and a
    caution banner says values are the last received ones. Turn the network back on: the
    badge returns to `CONNECTED` and the room reloads.
12. Background phone B for a minute, then reopen it. The room and the seat return from
    `localStorage`; the channel re-joins.

Record the result. If a step fails, note the badge state and the browser console — that
is what the connection states are for.

---

Monoposto Pit Wall is an independent community tool. It is not affiliated with
Monoposto or any game studio.
