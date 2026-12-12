# TESTING REPORT — MONOPOSTO PIT WALL (Milestone 1)

All results below were executed in this workspace on 12 December 2026.
Nothing in this file is projected or assumed.

> **Milestone 1.1 re-run** — sections 1–5 were executed again after the security
> changes; the current numbers are in [§7](#7-milestone-11-re-run). 56 local-mode
> assertions pass. Supabase mode is still **unverified by execution**.

## 1. Static checks

| Command | Result |
| --- | --- |
| `npx tsc --noEmit` | PASS, 0 errors (TypeScript 5.7, `strict` + `noUncheckedIndexedAccess`) |
| `npx next lint` | PASS, 0 warnings, 0 errors |
| `npm run build` | PASS, Next.js 15.5.29 production build, 14 routes, first-load JS 103 kB shared |

## 2. Server integration test

Command:

```bash
npm run build && npm run start -- -p 3100
BASE=http://127.0.0.1:3100 node scripts/smoke-test.mjs
```

Result: **46 passed, 0 failed** (`scripts/smoke-test.mjs`).

Covered:

**Room creation and codes**
- create returns 200, code matches `^[A-Z0-9]{6}$`
- two rooms never share a code
- short code → 400, unknown code → 404, lowercase code normalised and accepted

**Access control**
- third participant rejected → 409
- unknown token → 403, missing token → 401
- engineer cannot start a session → 403
- engineer cannot write telemetry → 403
- driver cannot log an engineer strategy call → 403
- telemetry before the session starts → 409
- ending a finished session twice → 409

**Realtime push (SSE in local mode)**
- stream delivers the initial state on connect
- presence shows driver online and engineer joined
- session start is pushed to the open stream
- six telemetry patches (lap, position, compound, wear, gap ahead, gap leader) are
  pushed with the newest values
- `source` stays `MANUAL`, snapshots accumulate, compound change logged as an event

**Validation**
- wear 140 % rejected → 400
- unknown compound rejected → 400
- empty radio message rejected → 400

**Collaboration**
- engineer radio stored and attributed to the engineer
- engineer strategy accepted
- driver pit request sets `pit_status = requested`
- pit stop record sets `pit_status = done`
- engineer disconnects → presence flips to offline on the next snapshot

## 3. Browser test (two clients, real UI)

Run with Playwright against the running dev server through the preview URL.
Two independent browser contexts (separate `localStorage`) acted as driver and engineer,
each at 390 × 844.

| Check | Result |
| --- | --- |
| Create room through the UI redirects to `/driver` | PASS |
| Six-character code stored on the device | PASS |
| Engineer joins through the UI → `/engineer` | PASS |
| Driver sees `PEER CONNECTED`, engineer sees `DRIVER ON` | PASS |
| Invalid code on a third client shows "No room with that code" | PASS |
| Session start unlocks and goes live | PASS |
| Lap, position, compound (MED), wear (50 %) reach the engineer tab without reload | PASS |
| Engineer sees `MANUAL` source label | PASS |
| Engineer radio "BOX THIS LAP" appears on the driver tab immediately | PASS |
| Driver pit request appears on the engineer tab immediately | PASS |
| Engineer strategy note appears in the driver's race log | PASS |
| Reload of the driver tab restores the seat and reconnects | PASS |
| `LEAVE ROOM` clears the stored seat and shows the empty state | PASS |
| `/race` empty state, 404 route render | PASS |
| Manifest 200 (3 icons) and service worker 200 (`application/javascript`) | PASS |

Screenshots captured from these sessions are in `docs/screenshots/`
(`driver-mobile.png`, `engineer-mobile.png`, `driver-desktop.png`,
`landing-desktop.png`, `join-error-mobile.png`, `driver-empty-mobile.png`).

Note: `PREVIEW` proxy responses for `/manifest.webmanifest` returned 403 inside one
playwright console log because that request did not carry the preview ticket;
fetching the manifest from the app context returned 200 with 3 icons.

## 4. Mobile layout review

Checked at 390 × 844 (primary target) and 1280 × 900 (desktop) on the driver,
engineer, race and landing screens. Findings fixed after review:

- `N/A` no longer shows a stray `s` unit next to gap fields.
- Landing capability grid no longer stretches rows to match the taller side column.

## 5. Not tested (and why)

| Item | Reason |
| --- | --- |
| Supabase mode: auth, RLS policies, RPCs, Realtime channels | No Supabase project credentials were available in this environment. The SQL migrations and client code are complete but **unverified against a live project**. Run the SQL, then repeat section 2 against the Supabase build |
| PWA install on a physical Android device | No device available. Manifest + service worker are served and the shell caches `/`, `/_next/static/*` and icons |
| Cross-network / mobile data session | Requires two devices on different networks |
| Voice / screen share | Not implemented in this milestone |

## 6. Reproducing

```bash
npm install
npm run typecheck && npm run lint && npm run build
npm run start -- -p 3100
BASE=http://127.0.0.1:3100 node scripts/smoke-test.mjs   # expect 56 passed, 0 failed
```

For the browser test, run `npm run dev`, open `/room/create` in one tab and
`/room/join` in a second (use a private window so the two seats do not share
`localStorage`).

## 7. Milestone 1.1 re-run

Executed on 12 December 2026 in this workspace, after the security changes.

### Static checks

| Command | Result |
| --- | --- |
| `npx tsc --noEmit` | PASS, 0 errors (`strict`, `noUncheckedIndexedAccess`) |
| `npx next lint` | PASS, 0 warnings, 0 errors |
| `npm run build` | see §7.3 |

### 7.1 Server integration test — LOCAL DEV MODE

```bash
BASE=http://127.0.0.1:3000 node scripts/smoke-test.mjs
```

Result: **56 passed, 0 failed.** The 46 Milestone 1 assertions still pass. Ten were
added:

| New assertion | Result |
| --- | --- |
| engineer cannot end a session → 403 | PASS |
| engineer cannot change pit status → 403 | PASS |
| forged seat token cannot write radio → 403 | PASS |
| duplicate join on a full room → 409 | PASS |
| invalid telemetry: negative lap → 400 | PASS |
| invalid telemetry: position 0 → 400 | PASS |
| invalid telemetry: negative gap → 400 | PASS |
| invalid telemetry: non-numeric wear → 400 | PASS |
| invalid telemetry: fractional lap → 400 | PASS |
| dropped stream reconnects and replays current state | PASS |

Milestone 1.1.1 added four assertions: `session_started` event written with the session,
`strategy card stored`, `strategy_logged` event written with the card, and `session_ended`
event written with the end. Result after the 1.1.1 changes: **60 passed, 0 failed.**

### 7.1b Write safety test — no server needed

```bash
npm run test:writes        # node scripts/write-safety-test.mjs
```

Result: **9 passed, 0 failed.** It reads `lib/clients/supabase.ts` and checks that every
write to the database goes through `throwing()`, that every insert and update reads the
written row back, that the five writes named in the 1.1.1 brief are all wrapped, and that
no statement updates `pit_status` through the table.

The check was tested against a broken copy of the file (the helper stripped from one
write). It failed with `unwrapped at line 453`, so it does catch a regression.

### 7.2 What these tests do and do not prove

These assertions run against the LOCAL DEV MODE backend (`/api/local/*`). They prove the
role rules, the validation and the SSE reconnect path of the local server. They do **not**
exercise any Supabase policy, RPC or realtime channel: that code has no test here.

### 7.3 Supabase mode

Not executed. No Supabase project credentials exist in this environment, so neither the
migrations nor the RLS policies nor the private realtime channels have been run. The
security fixes in `0003_security_hardening.sql` and `0004_race_sessions_columns.sql` are
reviewed SQL, not verified SQL.

`supabase/tests/race_sessions_privileges.sql` checks the 0004 result in one run: 10 columns
still writable, 6 columns not writable, `anon` with no `UPDATE`, no `DELETE`, the definer
function present and callable only by `authenticated`, and the update policy in place. It
raises an error if a check fails and prints `PIT WALL database checks passed: 20` when all
pass. Run it in the Supabase SQL editor after the migrations. It reads the catalogue only;
it cannot sign a user in, so the row tests below still need two accounts.

To verify, run the migrations, repeat §7.1 with the build pointed at the project, then
work through README §11 step by step. Open two browser profiles (two separate accounts)
and check these directly:

| Attack | Expected result |
| --- | --- |
| Engineer updates their `room_members` row (role → driver) | Permission denied (no write grant) |
| Engineer updates `race_sessions` (lap, wear) | 0 rows changed, no data written |
| Driver updates `rooms.engineer_id` or `rooms.code` | Permission denied (column not granted) |
| Engineer inserts a `radio_messages` row with `sender_role = 'driver'` | Row-level security violation |
| Engineer calls `set_pit_status()` | Error `Only the driver can change pit status.` |
| Driver updates `race_sessions.room_id`, `id`, `created_by`, `started_at` or `telemetry_source` | Permission denied for column (SQLSTATE 42501) |
| Driver updates `race_sessions.pit_status` directly | Permission denied for column (SQLSTATE 42501) |
| Driver updates `race_sessions.lap`, `compound`, `tyre_wear_pct`, gaps | Accepted; row and Realtime frame change |
| Unauthenticated client subscribes to `room:<CODE>` | Channel error, no events |

### 7.4 Browser test — two clients, connection states (LOCAL DEV MODE)

Two independent browser contexts (separate `localStorage`, shared preview sign-in) at
360 × 780 and 430 × 900, against the running dev server.

| Check | Result |
| --- | --- |
| Driver creates a room through the UI; code shown (e.g. `49BELT`) | PASS |
| Engineer joins from the second context → `/engineer` | PASS |
| Both screens show `CONNECTED`; engineer shows `DRIVER ON` and `PEER CONNECTED` | PASS |
| Driver starts the session; engineer shows `LIVE` without a reload | PASS |
| Compound changed on the driver; the engineer's session log shows `TYRE CHANGED TO MEDIUM` | PASS |
| Engineer sends `BOX THIS LAP`; it appears on the driver screen without a reload | PASS |
| Engineer source label reads `MANUAL` | PASS |
| Engineer network cut (`context.setOffline(true)`) → badge `DISCONNECTED` and the banner "Offline. No live sync. Values on screen are the last received ones." | PASS |
| Network restored → badge returns to `CONNECTED`, banner gone, `DRIVER ON` again | PASS |
| No horizontal overflow at 360 px (document scrollWidth 345) | PASS |

Screenshots: `docs/screenshots/driver-360.png`, `engineer-430.png`,
`engineer-offline-430.png`.

Note on the offline test: Playwright's offline emulation fires the browser `offline`
event, but `navigator.onLine` stays `true`. The first run showed the badge stuck on
`CONNECTED`; the local client was then changed to listen for the browser `offline`
event and to reopen the stream on `online`. The table above is the result after that
change. This is local-mode evidence only — a real phone radio drop is still untested.

### 7.5 Not tested

| Item | Reason |
| --- | --- |
| Supabase auth, RLS, RPCs, realtime channels | No credentials |
| Two physical Android phones on different networks | No devices available |
| PWA install on a device | No device available |
| `RECONNECTING` on a Supabase channel after a real drop | No Supabase credentials; only the local-mode equivalent was observed |
| Android device install, touch ergonomics, keyboard | No device available |

Nothing above is claimed as working.
