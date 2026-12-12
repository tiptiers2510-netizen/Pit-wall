/**
 * LOCAL DEV MODE smoke test.
 * Requires a running server: BASE=http://127.0.0.1:3000 node scripts/smoke-test.mjs
 */
const BASE = process.env.BASE ?? 'http://127.0.0.1:3000';

let passed = 0;
let failed = 0;
const failures = [];

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

async function json(url, init) {
  const response = await fetch(url, init);
  const body = await response.json().catch(() => null);
  return { status: response.status, body };
}

function post(url, payload) {
  return json(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

function sseReader(url) {
  const controller = new AbortController();
  const state = { buffer: '', reader: null };

  const ready = fetch(url, { signal: controller.signal }).then((response) => {
    if (!response.ok || !response.body) throw new Error(`stream failed: ${response.status}`);
    state.reader = response.body.getReader();
    return response.status;
  });

  async function nextFrame(timeoutMs = 5000) {
    const decoder = new TextDecoder();
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const marker = state.buffer.indexOf('\n\n');
      if (marker !== -1) {
        const raw = state.buffer.slice(0, marker);
        state.buffer = state.buffer.slice(marker + 2);
        if (raw.startsWith('event: state')) {
          const dataLine = raw.split('\n').find((line) => line.startsWith('data: '));
          if (dataLine) return JSON.parse(dataLine.slice(6));
        }
        continue;
      }
      const { value, done } = await state.reader.read();
      if (done) throw new Error('stream closed');
      state.buffer += decoder.decode(value, { stream: true });
    }
    throw new Error('timed out waiting for a frame');
  }

  /** Read frames until the stream is idle, then return the newest one. */
  async function settle(idleMs = 600) {
    let last = await nextFrame();
    for (;;) {
      try {
        last = await nextFrame(idleMs);
      } catch {
        return last;
      }
    }
  }

  return { ready, nextFrame, settle, close: () => controller.abort() };
}

async function main() {
  console.log(`\nMONOPOSTO PIT WALL — smoke test against ${BASE}\n`);

  // ── room creation ───────────────────────────────────────────────────
  const created = await json(`${BASE}/api/local/rooms`, { method: 'POST' });
  check('create room returns 200', created.status === 200, `status ${created.status}`);
  const code = created.body?.code ?? '';
  const driverToken = created.body?.token ?? '';
  check('code is 6 alphanumeric characters', /^[A-Z0-9]{6}$/.test(code), code);
  check('driver token issued', typeof driverToken === 'string' && driverToken.length > 10);

  const created2 = await json(`${BASE}/api/local/rooms`, { method: 'POST' });
  check('two rooms get different codes', created2.body?.code !== code);

  // ── invalid joins ───────────────────────────────────────────────────
  const badCode = await post(`${BASE}/api/local/rooms/join`, { code: 'ZZZZZZ' });
  check('unknown code is rejected (404)', badCode.status === 404, `status ${badCode.status}`);

  const shortCode = await post(`${BASE}/api/local/rooms/join`, { code: 'AB' });
  check('short code is rejected (400)', shortCode.status === 400, `status ${shortCode.status}`);

  const lower = await post(`${BASE}/api/local/rooms/join`, { code: code.toLowerCase() });
  check('lowercase code is normalised and accepted', lower.status === 200, `status ${lower.status}`);
  const engineerToken = lower.body?.token ?? '';
  check('engineer role returned', lower.body?.role === 'engineer');

  // ── duplicate / overflow join ───────────────────────────────────────
  const third = await post(`${BASE}/api/local/rooms/join`, { code });
  check('third participant is rejected (409)', third.status === 409, `status ${third.status}`);

  // ── authorisation ───────────────────────────────────────────────────
  const badToken = await json(`${BASE}/api/local/rooms/${code}?token=not-a-token`);
  check('unknown token is rejected (403)', badToken.status === 403, `status ${badToken.status}`);

  const noToken = await json(`${BASE}/api/local/rooms/${code}`);
  check('missing token is rejected (401)', noToken.status === 401, `status ${noToken.status}`);

  const engineerStart = await post(`${BASE}/api/local/rooms/${code}/actions`, {
    token: engineerToken,
    action: { type: 'start_session', totalLaps: 20 },
  });
  check('engineer cannot start a session (403)', engineerStart.status === 403, `status ${engineerStart.status}`);

  const engineerEnd = await post(`${BASE}/api/local/rooms/${code}/actions`, {
    token: engineerToken,
    action: { type: 'end_session' },
  });
  check('engineer cannot end a session (403)', engineerEnd.status === 403, `status ${engineerEnd.status}`);

  const engineerPit = await post(`${BASE}/api/local/rooms/${code}/actions`, {
    token: engineerToken,
    action: { type: 'set_pit_status', status: 'requested' },
  });
  check('engineer cannot change pit status (403)', engineerPit.status === 403, `status ${engineerPit.status}`);

  const forgedToken = await post(`${BASE}/api/local/rooms/${code}/actions`, {
    token: 'forged-seat-token',
    action: { type: 'radio', preset: 'PUSH', text: 'Impersonation attempt.' },
  });
  check('forged seat token cannot write radio (403)', forgedToken.status === 403, `status ${forgedToken.status}`);

  const duplicateJoin = await post(`${BASE}/api/local/rooms/join`, { code });
  check('duplicate join on a full room is rejected (409)', duplicateJoin.status === 409, `status ${duplicateJoin.status}`);

  const engineerTelemetry = await post(`${BASE}/api/local/rooms/${code}/actions`, {
    token: engineerToken,
    action: { type: 'telemetry', patch: { lap: 5 } },
  });
  check('engineer cannot edit telemetry (403)', engineerTelemetry.status === 403, `status ${engineerTelemetry.status}`);

  const telemetryBeforeStart = await post(`${BASE}/api/local/rooms/${code}/actions`, {
    token: driverToken,
    action: { type: 'telemetry', patch: { lap: 2 } },
  });
  check('telemetry before session is rejected (409)', telemetryBeforeStart.status === 409, `status ${telemetryBeforeStart.status}`);

  // ── session + realtime stream ───────────────────────────────────────
  const stream = sseReader(`${BASE}/api/local/rooms/${code}/stream?token=${driverToken}`);
  await stream.ready;
  const first = await stream.nextFrame();
  check('SSE delivers an initial state frame', first?.code === code);
  check('engineer is listed as joined', Boolean(first?.participants?.find((p) => p.role === 'engineer')?.joinedAt));
  check('driver is online in presence', Boolean(first?.participants?.find((p) => p.role === 'driver')?.online));

  const start = await post(`${BASE}/api/local/rooms/${code}/actions`, {
    token: driverToken,
    action: { type: 'start_session', totalLaps: 20 },
  });
  check('driver starts the session', start.status === 200, `status ${start.status}`);
  check('session is live', start.body?.session?.status === 'live');
  check(
    'session_started event written with the session',
    Boolean(start.body?.events?.find((event) => event.type === 'session_started')),
  );

  const startFrame = await stream.nextFrame();
  check('stream pushes the live session', startFrame?.session?.status === 'live');

  const updates = [
    { lap: 3 },
    { position: 4 },
    { compound: 'MEDIUM' },
    { wearPct: 42 },
    { gapAheadS: 1.4 },
    { gapLeaderS: 8.9 },
  ];
  for (const patch of updates) {
    const result = await post(`${BASE}/api/local/rooms/${code}/actions`, {
      token: driverToken,
      action: { type: 'telemetry', patch },
    });
    check(`telemetry update accepted: ${Object.keys(patch)[0]}`, result.status === 200, `status ${result.status}`);
  }

  const lastFrame = await stream.settle();
  check('broadcast carries latest lap', lastFrame?.session?.telemetry?.lap === 3, String(lastFrame?.session?.telemetry?.lap));
  check('broadcast carries tyre wear', lastFrame?.session?.telemetry?.wearPct === 42);
  check('telemetry source is MANUAL', lastFrame?.session?.telemetry?.source === 'MANUAL');
  check('snapshots are stored', (lastFrame?.snapshots?.length ?? 0) >= 6);
  check(
    'compound change event logged',
    Boolean(lastFrame?.events?.find((event) => event.type === 'compound_changed')),
  );

  // ── validation ──────────────────────────────────────────────────────
  const badWear = await post(`${BASE}/api/local/rooms/${code}/actions`, {
    token: driverToken,
    action: { type: 'telemetry', patch: { wearPct: 140 } },
  });
  check('out-of-range wear is rejected (400)', badWear.status === 400, `status ${badWear.status}`);

  const badCompound = await post(`${BASE}/api/local/rooms/${code}/actions`, {
    token: driverToken,
    action: { type: 'telemetry', patch: { compound: 'SUPERSOFT' } },
  });
  check('unknown compound is rejected (400)', badCompound.status === 400, `status ${badCompound.status}`);

  const badValues = [
    { label: 'negative lap', patch: { lap: -1 } },
    { label: 'position 0', patch: { position: 0 } },
    { label: 'negative gap', patch: { gapAheadS: -2 } },
    { label: 'non-numeric wear', patch: { wearPct: 'abc' } },
    { label: 'fractional lap', patch: { lap: 3.5 } },
  ];
  for (const item of badValues) {
    const result = await post(`${BASE}/api/local/rooms/${code}/actions`, {
      token: driverToken,
      action: { type: 'telemetry', patch: item.patch },
    });
    check(`invalid telemetry rejected: ${item.label} (400)`, result.status === 400, `status ${result.status}`);
  }

  // ── radio + strategy ────────────────────────────────────────────────
  const radio = await post(`${BASE}/api/local/rooms/${code}/actions`, {
    token: engineerToken,
    action: { type: 'radio', preset: 'BOX_THIS_LAP', text: 'Box this lap, box this lap.' },
  });
  check('engineer radio message accepted', radio.status === 200, `status ${radio.status}`);
  check('radio message stored', radio.body?.radio?.[0]?.senderRole === 'engineer');

  const emptyRadio = await post(`${BASE}/api/local/rooms/${code}/actions`, {
    token: engineerToken,
    action: { type: 'radio', preset: null, text: '   ' },
  });
  check('empty radio message rejected (400)', emptyRadio.status === 400, `status ${emptyRadio.status}`);

  const strategy = await post(`${BASE}/api/local/rooms/${code}/actions`, {
    token: engineerToken,
    action: { type: 'strategy', action: 'EXTEND_STINT', note: 'Target lap 18.' },
  });
  check('engineer strategy call accepted', strategy.status === 200, `status ${strategy.status}`);
  check('strategy card stored', strategy.body?.strategy?.[0]?.action === 'EXTEND_STINT');
  check(
    'strategy_logged event written with the card',
    Boolean(strategy.body?.events?.find((event) => event.type === 'strategy_logged')),
  );

  const driverStrategy = await post(`${BASE}/api/local/rooms/${code}/actions`, {
    token: driverToken,
    action: { type: 'strategy', action: 'PIT_NOW', note: '' },
  });
  check('driver cannot log engineer strategy (403)', driverStrategy.status === 403, `status ${driverStrategy.status}`);

  const pit = await post(`${BASE}/api/local/rooms/${code}/actions`, {
    token: driverToken,
    action: { type: 'request_pit' },
  });
  check('driver pit request accepted', pit.status === 200, `status ${pit.status}`);
  check('pit status is requested', pit.body?.session?.pitStatus === 'requested');

  const stop = await post(`${BASE}/api/local/rooms/${code}/actions`, {
    token: driverToken,
    action: { type: 'record_pit_stop' },
  });
  check('pit stop recorded', stop.body?.session?.pitStatus === 'done');

  // ── reconnection ────────────────────────────────────────────────────
  const reopened = sseReader(`${BASE}/api/local/rooms/${code}/stream?token=${engineerToken}`);
  await reopened.ready;
  const afterReconnect = await reopened.nextFrame();
  check(
    'a dropped stream reconnects and replays current state',
    afterReconnect?.session?.pitStatus === 'done' && afterReconnect?.session?.telemetry?.lap === 3,
    String(afterReconnect?.session?.pitStatus),
  );
  reopened.close();

  // ── presence / disconnect ───────────────────────────────────────────
  const engineerStream = sseReader(`${BASE}/api/local/rooms/${code}/stream?token=${engineerToken}`);
  await engineerStream.ready;
  const withEngineer = await engineerStream.nextFrame();
  check('engineer stream connects', withEngineer?.code === code);

  engineerStream.close();
  await new Promise((resolve) => setTimeout(resolve, 400));
  const afterLeave = await json(`${BASE}/api/local/rooms/${code}?token=${driverToken}`);
  check(
    'engineer goes offline when the stream closes',
    afterLeave.body?.participants?.find((p) => p.role === 'engineer')?.online === false,
  );

  stream.close();

  // ── end session ─────────────────────────────────────────────────────
  const end = await post(`${BASE}/api/local/rooms/${code}/actions`, {
    token: driverToken,
    action: { type: 'end_session' },
  });
  check('driver ends the session', end.status === 200 && end.body?.session?.status === 'finished');
  check('lifecycle reports ended', end.body?.lifecycle === 'ended');
  check(
    'session_ended event written with the end',
    Boolean(end.body?.events?.find((event) => event.type === 'session_ended')),
  );

  const doubleEnd = await post(`${BASE}/api/local/rooms/${code}/actions`, {
    token: driverToken,
    action: { type: 'end_session' },
  });
  check('ending twice is rejected (409)', doubleEnd.status === 409, `status ${doubleEnd.status}`);

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) {
    console.log(`Failures: ${failures.join(', ')}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error('Smoke test crashed:', error);
  process.exitCode = 1;
});
