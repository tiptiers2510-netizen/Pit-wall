# TESTING REPORT — MONOPOSTO PIT WALL (Milestone 1)

All results below were executed in this workspace on 12 December 2026.
Nothing in this file is projected or assumed.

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
BASE=http://127.0.0.1:3100 node scripts/smoke-test.mjs   # expect 46 passed, 0 failed
```

For the browser test, run `npm run dev`, open `/room/create` in one tab and
`/room/join` in a second (use a private window so the two seats do not share
`localStorage`).
