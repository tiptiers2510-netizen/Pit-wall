# MONOPOSTO PIT WALL

**DRIVER CONNECTED. ENGINEER READY.**

A two-person driver / race engineer companion app for sim racing. The driver enters
the car's numbers on a phone; the engineer watches the same session from the pit
wall and answers on the radio. Built as an installable Progressive Web App for
Android first (360–430 px), scaling to desktop.

![Driver cockpit](docs/screenshots/driver-mobile.png)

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
BASE=http://127.0.0.1:3000 node scripts/smoke-test.mjs   # 46 server-side assertions
```

`npm run icons` regenerates the PWA icon set (no image tooling needed).

---

## 5. Supabase setup

1. Create a project at [supabase.com](https://supabase.com) (free tier is enough).
2. Run the migrations, in order, in the SQL editor (or with the Supabase CLI:
   `supabase link` then `supabase db push`):
   - `supabase/migrations/0001_init.sql` — tables, constraints, indexes, RLS, RPCs, triggers
   - `supabase/migrations/0002_realtime.sql` — publication and private channel policy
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
| `rooms` | Read only by the two seat holders. Created only through the `create_room()` RPC (SECURITY DEFINER). Only the driver can update |
| `room_members` | Unique `(room_id, role)` — exactly one driver and one engineer. A user can only write their own seat |
| `race_sessions` | Members read; only the driver inserts/updates. A partial unique index allows one live session per room |
| `telemetry_snapshots` | Members read; only the driver inserts, and only with `source = 'MANUAL'` |
| `radio_messages`, `strategy_recommendations`, `race_events` | Members read; inserts must reference a room the caller belongs to and carry the caller's id |
| `profiles` | Own row only |
| Realtime | Private channels named `room:<CODE>`; `realtime.messages` policies check membership of that code, so a valid code alone does not grant a subscription |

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

- **Supabase path is code-complete but untested here** — no credentials were available in
  the build environment. See `TESTING.md`.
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

Monoposto Pit Wall is an independent community tool. It is not affiliated with
Monoposto or any game studio.
