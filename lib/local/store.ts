/**
 * LOCAL DEV MODE backend store.
 *
 * This is a deliberately small in-memory implementation used only when no
 * Supabase credentials are configured. It exists so the driver/engineer
 * experience can be exercised end to end without a database.
 *
 * Limits (documented in README):
 *  - State lives in the memory of one Node process (lost on restart).
 *  - Two browser tabs on the same server instance only.
 *  - No persistence, no cross-device sync.
 */

import { randomInt, randomUUID } from 'node:crypto';
import type {
  Compound,
  PitStatus,
  PitWallAction,
  PresetCode,
  RaceEvent,
  RaceEventType,
  RadioMessage,
  Role,
  RoomLifecycle,
  RoomSnapshot,
  SessionStatus,
  StrategyRecommendation,
  TelemetryFrame,
} from '@/lib/domain/types';
import { COMPOUNDS, PIT_STATUSES } from '@/lib/domain/types';
import { RADIO_PRESETS, STRATEGY_OPTIONS } from '@/lib/domain/presets';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_SNAPSHOTS = 240;
const MAX_EVENTS = 200;
const MAX_RADIO = 200;
const MAX_STRATEGY = 100;
const ROOM_TTL_MS = 6 * 60 * 60 * 1000;

export class LocalApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'LocalApiError';
  }
}

interface LocalSession {
  id: string;
  status: SessionStatus;
  startedAt: string;
  endedAt: string | null;
  pitStatus: PitStatus;
  pitStops: number;
  telemetry: TelemetryFrame;
}

interface LocalRoom {
  id: string;
  code: string;
  createdAt: string;
  driverToken: string;
  engineerToken: string | null;
  driverJoinedAt: string;
  engineerJoinedAt: string | null;
  session: LocalSession | null;
  snapshots: TelemetryFrame[];
  events: RaceEvent[];
  radio: RadioMessage[];
  strategy: StrategyRecommendation[];
  connections: Record<Role, number>;
  listeners: Set<(snapshot: RoomSnapshot) => void>;
  lastActivity: number;
}

type Store = Map<string, LocalRoom>;

const globalStore = globalThis as unknown as { __monopostoLocalStore?: Store };
const store: Store = (globalStore.__monopostoLocalStore ??= new Map<string, LocalRoom>());

function nowIso(): string {
  return new Date().toISOString();
}

function generateCode(): string {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    let code = '';
    for (let i = 0; i < 6; i += 1) {
      code += ALPHABET[randomInt(0, ALPHABET.length)];
    }
    if (!findRoomByCode(code)) return code;
  }
  throw new LocalApiError(503, 'Could not allocate a room code. Try again.');
}

export function normalizeCode(raw: unknown): string {
  if (typeof raw !== 'string') throw new LocalApiError(400, 'Room code is required.');
  const code = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 6) throw new LocalApiError(400, 'Room code must be 6 characters.');
  return code;
}

function findRoomByCode(code: string): LocalRoom | undefined {
  for (const room of store.values()) {
    if (room.code === code) return room;
  }
  return undefined;
}

function pruneRooms(): void {
  const cutoff = Date.now() - ROOM_TTL_MS;
  for (const [id, room] of store) {
    if (room.lastActivity < cutoff && room.connections.driver + room.connections.engineer === 0) {
      store.delete(id);
    }
  }
}

export function lifecycleOf(room: LocalRoom): RoomLifecycle {
  if (room.session?.status === 'live') return 'live';
  if (room.session) return 'ended';
  if (room.engineerToken) return 'ready';
  return 'waiting';
}

export function buildSnapshot(room: LocalRoom): RoomSnapshot {
  return {
    roomId: room.id,
    code: room.code,
    lifecycle: lifecycleOf(room),
    session: room.session
      ? {
          id: room.session.id,
          status: room.session.status,
          startedAt: room.session.startedAt,
          endedAt: room.session.endedAt,
          pitStatus: room.session.pitStatus,
          telemetry: room.session.telemetry,
        }
      : null,
    participants: [
      {
        role: 'driver',
        online: room.connections.driver > 0,
        joinedAt: room.driverJoinedAt,
      },
      {
        role: 'engineer',
        online: room.engineerToken ? room.connections.engineer > 0 : false,
        joinedAt: room.engineerJoinedAt,
      },
    ],
    snapshots: room.snapshots.slice(-40).reverse(),
    events: room.events.slice(-40).reverse(),
    radio: room.radio.slice(-40).reverse(),
    strategy: room.strategy.slice(-40).reverse(),
    serverTime: nowIso(),
  };
}

function notify(room: LocalRoom): void {
  room.lastActivity = Date.now();
  const snapshot = buildSnapshot(room);
  for (const listener of room.listeners) {
    try {
      listener(snapshot);
    } catch {
      room.listeners.delete(listener);
    }
  }
}

function logEvent(
  room: LocalRoom,
  type: RaceEventType,
  actorRole: Role | 'system',
  message: string,
): void {
  room.events.push({ id: randomUUID(), type, actorRole, message, createdAt: nowIso() });
  if (room.events.length > MAX_EVENTS) room.events.splice(0, room.events.length - MAX_EVENTS);
}

export function createRoom(): { room: LocalRoom; token: string } {
  pruneRooms();
  const room: LocalRoom = {
    id: randomUUID(),
    code: generateCode(),
    createdAt: nowIso(),
    driverToken: randomUUID(),
    engineerToken: null,
    driverJoinedAt: nowIso(),
    engineerJoinedAt: null,
    session: null,
    snapshots: [],
    events: [],
    radio: [],
    strategy: [],
    connections: { driver: 0, engineer: 0 },
    listeners: new Set(),
    lastActivity: Date.now(),
  };
  store.set(room.id, room);
  logEvent(room, 'room_created', 'driver', 'Room created. Waiting for the engineer to link.');
  return { room, token: room.driverToken };
}

export function joinRoom(rawCode: unknown): { room: LocalRoom; token: string } {
  const code = normalizeCode(rawCode);
  const room = findRoomByCode(code);
  if (!room) throw new LocalApiError(404, 'No room with that code.');
  if (room.engineerToken) {
    throw new LocalApiError(409, 'This room already has an engineer. Only two people may join.');
  }
  room.engineerToken = randomUUID();
  room.engineerJoinedAt = nowIso();
  logEvent(room, 'member_joined', 'engineer', 'Engineer linked to the room.');
  notify(room);
  return { room, token: room.engineerToken };
}

function requireRoomByCode(rawCode: string): LocalRoom {
  const room = findRoomByCode(normalizeCode(rawCode));
  if (!room) throw new LocalApiError(404, 'No room with that code.');
  return room;
}

function requireRole(room: LocalRoom, token: unknown): Role {
  if (typeof token !== 'string' || token.length === 0) {
    throw new LocalApiError(401, 'Missing room token.');
  }
  if (token === room.driverToken) return 'driver';
  if (room.engineerToken && token === room.engineerToken) return 'engineer';
  throw new LocalApiError(403, 'This token does not belong to the room.');
}

export function getRoomForToken(
  rawCode: string,
  token: unknown,
): { room: LocalRoom; role: Role } {
  const room = requireRoomByCode(rawCode);
  const role = requireRole(room, token);
  return { room, role };
}

/* ── validation ─────────────────────────────────────────────────────── */

function intIn(value: unknown, min: number, max: number, field: string): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < min || num > max) {
    throw new LocalApiError(400, `${field} must be a whole number between ${min} and ${max}.`);
  }
  return num;
}

function numIn(value: unknown, min: number, max: number, field: string): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < min || num > max) {
    throw new LocalApiError(400, `${field} must be a number between ${min} and ${max}.`);
  }
  return Math.round(num * 1000) / 1000;
}

function optionalText(value: unknown, maxLength: number): string {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') throw new LocalApiError(400, 'Text must be a string.');
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new LocalApiError(400, `Text must be ${maxLength} characters or fewer.`);
  }
  return trimmed;
}

function parseCompound(value: unknown): Compound {
  if (typeof value !== 'string' || !isCompound(value)) {
    throw new LocalApiError(400, 'Unknown tyre compound.');
  }
  return value;
}

function isCompound(value: string): value is Compound {
  return (COMPOUNDS as readonly string[]).includes(value);
}

function liveSession(room: LocalRoom): LocalSession {
  if (!room.session || room.session.status !== 'live') {
    throw new LocalApiError(409, 'No live session. Start a session first.');
  }
  return room.session;
}

/* ── actions ────────────────────────────────────────────────────────── */

export function applyAction(
  rawCode: string,
  token: unknown,
  action: unknown,
): RoomSnapshot {
  const room = requireRoomByCode(rawCode);
  const role = requireRole(room, token);
  if (!action || typeof action !== 'object' || typeof (action as { type?: unknown }).type !== 'string') {
    throw new LocalApiError(400, 'Action payload is invalid.');
  }
  const payload = action as PitWallAction;

  switch (payload.type) {
    case 'start_session': {
      if (role !== 'driver') throw new LocalApiError(403, 'Only the driver can start a session.');
      if (room.session?.status === 'live') {
        throw new LocalApiError(409, 'A session is already live.');
      }
      const totalLaps =
        payload.totalLaps === null || payload.totalLaps === undefined
          ? null
          : intIn(payload.totalLaps, 1, 999, 'Total laps');
      room.session = {
        id: randomUUID(),
        status: 'live',
        startedAt: nowIso(),
        endedAt: null,
        pitStatus: 'none',
        pitStops: 0,
        telemetry: {
          lap: 1,
          totalLaps,
          position: null,
          compound: null,
          wearPct: null,
          gapAheadS: null,
          gapLeaderS: null,
          source: 'MANUAL',
          recordedAt: nowIso(),
        },
      };
      logEvent(
        room,
        'session_started',
        'driver',
        totalLaps ? `Session started. ${totalLaps} laps planned.` : 'Session started.',
      );
      break;
    }

    case 'end_session': {
      if (role !== 'driver') throw new LocalApiError(403, 'Only the driver can end a session.');
      const session = liveSession(room);
      session.status = 'finished';
      session.endedAt = nowIso();
      logEvent(
        room,
        'session_ended',
        'driver',
        `Session ended on lap ${session.telemetry.lap ?? 'N/A'}.`,
      );
      break;
    }

    case 'telemetry': {
      if (role !== 'driver') throw new LocalApiError(403, 'Only the driver can send telemetry.');
      const session = liveSession(room);
      const patch = payload.patch;
      if (!patch || typeof patch !== 'object') {
        throw new LocalApiError(400, 'Telemetry patch is invalid.');
      }
      const next: TelemetryFrame = { ...session.telemetry };
      if (patch.lap !== undefined) next.lap = intIn(patch.lap, 0, 999, 'Lap');
      if (patch.totalLaps !== undefined) {
        next.totalLaps = patch.totalLaps === null ? null : intIn(patch.totalLaps, 1, 999, 'Total laps');
      }
      if (patch.position !== undefined) {
        next.position = patch.position === null ? null : intIn(patch.position, 1, 99, 'Position');
      }
      if (patch.compound !== undefined) next.compound = parseCompound(patch.compound);
      if (patch.wearPct !== undefined) {
        next.wearPct = patch.wearPct === null ? null : numIn(patch.wearPct, 0, 100, 'Tyre wear');
      }
      if (patch.gapAheadS !== undefined) {
        next.gapAheadS =
          patch.gapAheadS === null ? null : numIn(patch.gapAheadS, 0, 3600, 'Gap to car ahead');
      }
      if (patch.gapLeaderS !== undefined) {
        next.gapLeaderS =
          patch.gapLeaderS === null ? null : numIn(patch.gapLeaderS, 0, 3600, 'Gap to leader');
      }
      next.source = 'MANUAL';
      next.recordedAt = nowIso();

      if (session.telemetry.compound !== next.compound && next.compound) {
        logEvent(
          room,
          'compound_changed',
          'driver',
          `Tyre changed to ${next.compound} on lap ${next.lap ?? 'N/A'} (${Math.round(next.wearPct ?? 0)}% wear).`,
        );
      }
      session.telemetry = next;
      room.snapshots.push(next);
      if (room.snapshots.length > MAX_SNAPSHOTS) {
        room.snapshots.splice(0, room.snapshots.length - MAX_SNAPSHOTS);
      }
      break;
    }

    case 'request_pit': {
      if (role !== 'driver') throw new LocalApiError(403, 'Only the driver can request a pit stop.');
      const session = liveSession(room);
      session.pitStatus = 'requested';
      const note = optionalText(payload.note, 160);
      room.strategy.push({
        id: randomUUID(),
        authorRole: 'driver',
        action: 'PIT_NOW',
        note: note || 'Pit request sent from the car.',
        status: 'open',
        createdAt: nowIso(),
      });
      trim(room.strategy, MAX_STRATEGY);
      logEvent(room, 'pit_requested', 'driver', note ? `Pit requested: ${note}` : 'Pit requested from the car.');
      break;
    }

    case 'record_pit_stop': {
      if (role !== 'driver') throw new LocalApiError(403, 'Only the driver can record a pit stop.');
      const session = liveSession(room);
      const note = optionalText(payload.note, 160);
      session.pitStops += 1;
      session.pitStatus = 'done';
      logEvent(
        room,
        'pit_stop_recorded',
        'driver',
        `Pit stop ${session.pitStops} recorded on lap ${session.telemetry.lap ?? 'N/A'}.${note ? ` ${note}` : ''}`,
      );
      break;
    }

    case 'set_pit_status': {
      if (role !== 'driver') throw new LocalApiError(403, 'Only the driver can change pit status.');
      const session = liveSession(room);
      if (!PIT_STATUSES.includes(payload.status)) {
        throw new LocalApiError(400, 'Unknown pit status.');
      }
      session.pitStatus = payload.status;
      logEvent(room, 'pit_status_changed', 'driver', `Pit status set to ${payload.status.toUpperCase()}.`);
      break;
    }

    case 'radio': {
      if (role !== 'driver' && role !== 'engineer') {
        throw new LocalApiError(403, 'Not a room member.');
      }
      const preset =
        payload.preset === null || payload.preset === undefined
          ? null
          : RADIO_PRESETS.find((item) => item.code === payload.preset)?.code ?? null;
      if (payload.preset && !preset) throw new LocalApiError(400, 'Unknown radio preset.');
      const custom = optionalText(payload.text, 240);
      const body = custom || RADIO_PRESETS.find((item) => item.code === preset)?.body || '';
      if (!body) throw new LocalApiError(400, 'Radio message is empty.');
      const message: RadioMessage = {
        id: randomUUID(),
        senderRole: role,
        preset: preset as PresetCode | null,
        body,
        createdAt: nowIso(),
      };
      room.radio.push(message);
      trim(room.radio, MAX_RADIO);
      logEvent(room, 'radio_sent', role, `${role === 'engineer' ? 'Engineer' : 'Driver'}: ${body}`);
      break;
    }

    case 'strategy': {
      if (role !== 'engineer') {
        throw new LocalApiError(403, 'Only the engineer can log strategy calls.');
      }
      const option = STRATEGY_OPTIONS.find((item) => item.action === payload.action);
      if (!option) throw new LocalApiError(400, 'Unknown strategy action.');
      const note = optionalText(payload.note, 240);
      room.strategy.push({
        id: randomUUID(),
        authorRole: 'engineer',
        action: option.action,
        note,
        status: 'open',
        createdAt: nowIso(),
      });
      trim(room.strategy, MAX_STRATEGY);
      logEvent(
        room,
        'strategy_logged',
        'engineer',
        `Strategy: ${option.label}${note ? ` — ${note}` : ''}`,
      );
      break;
    }

    default:
      throw new LocalApiError(400, 'Unsupported action.');
  }

  const snapshot = buildSnapshot(room);
  notify(room);
  return snapshot;
}

function trim(list: unknown[], max: number): void {
  if (list.length > max) list.splice(0, list.length - max);
}

/* ── presence ───────────────────────────────────────────────────────── */

export function attachListener(
  room: LocalRoom,
  role: Role,
  listener: (snapshot: RoomSnapshot) => void,
): () => void {
  room.connections[role] += 1;
  room.listeners.add(listener);
  notify(room);
  let detached = false;
  return () => {
    if (detached) return;
    detached = true;
    room.listeners.delete(listener);
    room.connections[role] = Math.max(0, room.connections[role] - 1);
    notify(room);
  };
}

export function touch(room: LocalRoom): void {
  room.lastActivity = Date.now();
}

export function getSnapshotFor(rawCode: string, token: unknown): RoomSnapshot {
  const { room } = getRoomForToken(rawCode, token);
  return buildSnapshot(room);
}

export function roomCount(): number {
  return store.size;
}
