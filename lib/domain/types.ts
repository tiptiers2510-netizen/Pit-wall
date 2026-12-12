/**
 * Core domain types shared by the UI, the local dev backend and the
 * Supabase backend. Keep this file free of framework imports.
 */

export type Role = 'driver' | 'engineer';

export const COMPOUNDS = ['SOFT', 'MEDIUM', 'HARD', 'INTERMEDIATE', 'WET'] as const;
export type Compound = (typeof COMPOUNDS)[number];

/** Every telemetry value carries its provenance. Nothing is implied. */
export type TelemetrySource = 'MANUAL' | 'AUTOMATIC';

export type SessionStatus = 'live' | 'finished';

export type PitStatus = 'none' | 'requested' | 'in_pit' | 'done';

export const PIT_STATUSES: PitStatus[] = ['none', 'requested', 'in_pit', 'done'];

export type PresetCode =
  | 'PUSH'
  | 'MANAGE_TYRES'
  | 'BOX_THIS_LAP'
  | 'STAY_OUT'
  | 'DEFEND'
  | 'ATTACK'
  | 'SAVE_TYRES';

export interface TelemetryFrame {
  lap: number | null;
  totalLaps: number | null;
  position: number | null;
  compound: Compound | null;
  wearPct: number | null;
  gapAheadS: number | null;
  gapLeaderS: number | null;
  source: TelemetrySource;
  recordedAt: string;
}

export type TelemetryPatch = Partial<
  Pick<
    TelemetryFrame,
    'lap' | 'totalLaps' | 'position' | 'compound' | 'wearPct' | 'gapAheadS' | 'gapLeaderS'
  >
>;

export interface RaceSession {
  id: string;
  status: SessionStatus;
  startedAt: string;
  endedAt: string | null;
  pitStatus: PitStatus;
  telemetry: TelemetryFrame;
}

export type RaceEventType =
  | 'room_created'
  | 'member_joined'
  | 'session_started'
  | 'session_ended'
  | 'pit_requested'
  | 'pit_stop_recorded'
  | 'pit_status_changed'
  | 'compound_changed'
  | 'radio_sent'
  | 'strategy_logged';

export interface RaceEvent {
  id: string;
  type: RaceEventType;
  actorRole: Role | 'system';
  message: string;
  createdAt: string;
}

export interface RadioMessage {
  id: string;
  senderRole: Role;
  preset: PresetCode | null;
  body: string;
  createdAt: string;
}

export type StrategyAction = 'PIT_NOW' | 'STAY_OUT' | 'EXTEND_STINT' | 'SAVE_TYRES' | 'ATTACK';

export interface StrategyRecommendation {
  id: string;
  authorRole: Role;
  action: StrategyAction;
  note: string;
  status: 'open' | 'acknowledged';
  createdAt: string;
}

export interface ParticipantState {
  role: Role;
  online: boolean;
  joinedAt: string | null;
}

export type RoomLifecycle = 'waiting' | 'ready' | 'live' | 'ended';

export interface RoomSnapshot {
  roomId: string;
  code: string;
  lifecycle: RoomLifecycle;
  session: RaceSession | null;
  participants: ParticipantState[];
  snapshots: TelemetryFrame[];
  events: RaceEvent[];
  radio: RadioMessage[];
  strategy: StrategyRecommendation[];
  serverTime: string;
}

export interface RoomMembership {
  code: string;
  roomId: string;
  role: Role;
  /** Local dev mode only: opaque server token. */
  token?: string;
}

/** Actions the UI can request. Both backends validate these server-side. */
export type PitWallAction =
  | { type: 'start_session'; totalLaps: number | null }
  | { type: 'end_session' }
  | { type: 'telemetry'; patch: TelemetryPatch }
  | { type: 'request_pit'; note?: string }
  | { type: 'record_pit_stop'; note?: string }
  | { type: 'set_pit_status'; status: PitStatus }
  | { type: 'radio'; preset: PresetCode | null; text: string }
  | { type: 'strategy'; action: StrategyAction; note: string };

export interface PitWallClient {
  readonly mode: 'local' | 'supabase';
  readonly role: Role;
  readonly membership: RoomMembership;
  /** Subscribe to room state. Returns an unsubscribe function. */
  subscribe(
    onState: (state: RoomSnapshot) => void,
    onStatus?: (status: ConnectionStatus) => void,
  ): () => void;
  dispatch(action: PitWallAction): Promise<void>;
}

export type ConnectionStatus =
  | 'connecting'
  | 'online'
  | 'reconnecting'
  | 'offline'
  | 'unauthorized';
