'use client';

import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import type {
  ConnectionStatus,
  Compound,
  ParticipantState,
  PitStatus,
  PitWallAction,
  PitWallClient,
  PresetCode,
  RaceEvent,
  RadioMessage,
  Role,
  RoomLifecycle,
  RoomMembership,
  RoomSnapshot,
  SessionStatus,
  StrategyRecommendation,
  TelemetryFrame,
} from '@/lib/domain/types';

/* ── row shapes (hand-written; see supabase/migrations) ──────────────── */

interface RoomRow {
  id: string;
  code: string;
  driver_id: string;
  engineer_id: string | null;
  created_at: string;
}

interface SessionRow {
  id: string;
  status: SessionStatus;
  started_at: string;
  ended_at: string | null;
  lap: number | null;
  total_laps: number | null;
  position: number | null;
  compound: Compound | null;
  tyre_wear_pct: number | null;
  gap_ahead_s: number | null;
  gap_leader_s: number | null;
  pit_status: PitStatus;
  updated_at: string;
  telemetry_source: 'MANUAL' | 'AUTOMATIC';
}

interface SnapshotRow {
  lap: number | null;
  total_laps: number | null;
  position: number | null;
  compound: Compound | null;
  tyre_wear_pct: number | null;
  gap_ahead_s: number | null;
  gap_leader_s: number | null;
  source: 'MANUAL' | 'AUTOMATIC';
  recorded_at: string;
}

interface EventRow {
  id: string;
  type: RaceEvent['type'];
  actor_role: Role | 'system';
  message: string;
  created_at: string;
}

interface RadioRow {
  id: string;
  sender_role: Role;
  preset: PresetCode | null;
  body: string;
  created_at: string;
}

interface StrategyRow {
  id: string;
  author_role: Role;
  action: StrategyRecommendation['action'];
  note: string;
  status: 'open' | 'acknowledged';
  created_at: string;
}

interface MemberRow {
  user_id: string;
  role: Role;
  joined_at: string;
  online: boolean;
}

function client(): SupabaseClient {
  return getSupabaseBrowserClient();
}

function browserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

async function requireUserId(): Promise<string> {
  const supabase = client();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error('Sign in is required.');
  return data.user.id;
}

async function throwing<T>(promise: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await promise;
  if (error) throw new Error(error.message);
  if (data === null) throw new Error('The backend returned no data.');
  return data;
}

/* ── room lifecycle ─────────────────────────────────────────────────── */

export async function createSupabaseRoom(): Promise<RoomMembership> {
  await requireUserId();
  const data = await throwing<{ room_id: string; code: string }>(
    client().rpc('create_room'),
  );
  return { roomId: data.room_id, code: data.code, role: 'driver' };
}

export async function joinSupabaseRoom(code: string): Promise<RoomMembership> {
  await requireUserId();
  const data = await throwing<{ room_id: string; code: string; role: Role }>(
    client().rpc('join_room', { p_code: code.trim().toUpperCase() }),
  );
  return { roomId: data.room_id, code: data.code, role: data.role };
}

export async function signOut(): Promise<void> {
  await client().auth.signOut();
}

export async function signInWithEmail(email: string): Promise<void> {
  const redirectTo = `${window.location.origin}/room/join`;
  const { error } = await client().auth.signInWithOtp({
    email,
    options: { emailRedirectTo: redirectTo },
  });
  if (error) throw new Error(error.message);
}

export async function currentUserEmail(): Promise<string | null> {
  const { data } = await client().auth.getUser();
  return data.user?.email ?? null;
}

/* ── mapping ────────────────────────────────────────────────────────── */

function toFrame(row: SnapshotRow): TelemetryFrame {
  return {
    lap: row.lap,
    totalLaps: row.total_laps,
    position: row.position,
    compound: row.compound,
    wearPct: row.tyre_wear_pct,
    gapAheadS: row.gap_ahead_s,
    gapLeaderS: row.gap_leader_s,
    source: row.source,
    recordedAt: row.recorded_at,
  };
}

function frameFromSession(row: SessionRow): TelemetryFrame {
  return {
    lap: row.lap,
    totalLaps: row.total_laps,
    position: row.position,
    compound: row.compound,
    wearPct: row.tyre_wear_pct,
    gapAheadS: row.gap_ahead_s,
    gapLeaderS: row.gap_leader_s,
    source: row.telemetry_source,
    recordedAt: row.updated_at,
  };
}

function lifecycleOf(room: RoomRow, session: SessionRow | null): RoomLifecycle {
  if (session?.status === 'live') return 'live';
  if (session) return 'ended';
  if (room.engineer_id) return 'ready';
  return 'waiting';
}

export function createSupabasePitWallClient(membership: RoomMembership): PitWallClient {
  const stateListeners = new Set<(snapshot: RoomSnapshot) => void>();
  const statusListeners = new Set<(status: ConnectionStatus) => void>();
  let channel: RealtimeChannel | null = null;
  let latest: RoomSnapshot | null = null;
  let reloadTimer: ReturnType<typeof setTimeout> | null = null;
  let role: Role = membership.role;
  let online: ParticipantState[] = [];

  const setStatus = (status: ConnectionStatus) => {
    for (const listener of statusListeners) listener(status);
  };

  const emit = (snapshot: RoomSnapshot) => {
    latest = snapshot;
    for (const listener of stateListeners) listener(snapshot);
  };

  async function load(): Promise<void> {
    const supabase = client();
    const room = await throwing<RoomRow>(
      supabase.from('rooms').select('*').eq('id', membership.roomId).single(),
    );

    const { data: sessionRows } = await supabase
      .from('race_sessions')
      .select('*')
      .eq('room_id', membership.roomId)
      .order('started_at', { ascending: false })
      .limit(1);
    const session = ((sessionRows ?? []) as SessionRow[])[0] ?? null;

    const [snapshots, events, radio, strategy, members] = await Promise.all([
      supabase
        .from('telemetry_snapshots')
        .select('*')
        .eq('room_id', membership.roomId)
        .order('recorded_at', { ascending: false })
        .limit(40),
      supabase
        .from('race_events')
        .select('*')
        .eq('room_id', membership.roomId)
        .order('created_at', { ascending: false })
        .limit(40),
      supabase
        .from('radio_messages')
        .select('*')
        .eq('room_id', membership.roomId)
        .order('created_at', { ascending: false })
        .limit(40),
      supabase
        .from('strategy_recommendations')
        .select('*')
        .eq('room_id', membership.roomId)
        .order('created_at', { ascending: false })
        .limit(40),
      supabase.from('room_members').select('*').eq('room_id', membership.roomId),
    ]);

    const memberRows = (members.data ?? []) as MemberRow[];

    const participants: ParticipantState[] = (['driver', 'engineer'] as Role[]).map((r) => {
      const row = memberRows.find((item) => item.role === r);
      const presence = online.find((item) => item.role === r);
      return {
        role: r,
        online: Boolean(presence?.online ?? row?.online),
        joinedAt: row?.joined_at ?? null,
      };
    });

    emit({
      roomId: room.id,
      code: room.code,
      lifecycle: lifecycleOf(room, session),
      session: session
        ? {
            id: session.id,
            status: session.status,
            startedAt: session.started_at,
            endedAt: session.ended_at,
            pitStatus: session.pit_status,
            telemetry: frameFromSession(session),
          }
        : null,
      participants,
      snapshots: ((snapshots.data ?? []) as SnapshotRow[]).map(toFrame),
      events: ((events.data ?? []) as EventRow[]).map((row) => ({
        id: row.id,
        type: row.type,
        actorRole: row.actor_role,
        message: row.message,
        createdAt: row.created_at,
      })),
      radio: ((radio.data ?? []) as RadioRow[]).map((row) => ({
        id: row.id,
        senderRole: row.sender_role,
        preset: row.preset,
        body: row.body,
        createdAt: row.created_at,
      })),
      strategy: ((strategy.data ?? []) as StrategyRow[]).map((row) => ({
        id: row.id,
        authorRole: row.author_role,
        action: row.action,
        note: row.note,
        status: row.status,
        createdAt: row.created_at,
      })),
      serverTime: new Date().toISOString(),
    });
  }

  const scheduleReload = () => {
    if (reloadTimer) clearTimeout(reloadTimer);
    reloadTimer = setTimeout(() => {
      void load().catch((error: unknown) => {
        console.error('[pit-wall] reload failed', error);
      });
    }, 80);
  };

  async function openChannel(userId: string): Promise<void> {
    // One channel per client. A second subscribe must not create a duplicate.
    if (channel) return;
    const supabase = client();
    const { data } = await supabase.auth.getSession();
    const accessToken = data.session?.access_token;
    if (accessToken) supabase.realtime.setAuth(accessToken);

    const realtimeChannel = supabase.channel(`room:${membership.code}`, {
      config: {
        private: true,
        presence: { key: userId },
        broadcast: { self: true },
      },
    });

    const tables: { table: string }[] = [
      { table: 'race_sessions' },
      { table: 'telemetry_snapshots' },
      { table: 'race_events' },
      { table: 'radio_messages' },
      { table: 'strategy_recommendations' },
      { table: 'room_members' },
      { table: 'rooms' },
    ];

    for (const { table } of tables) {
      realtimeChannel.on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table,
          filter: table === 'rooms' ? `id=eq.${membership.roomId}` : `room_id=eq.${membership.roomId}`,
        },
        () => scheduleReload(),
      );
    }

    realtimeChannel.on('presence', { event: 'sync' }, () => {
      const state = realtimeChannel.presenceState<{ role?: Role; online?: boolean }>();
      const next: ParticipantState[] = [];
      for (const roleKey of ['driver', 'engineer'] as Role[]) {
        const present = Object.values(state)
          .flat()
          .some((entry) => entry.role === roleKey);
        next.push({ role: roleKey, online: present, joinedAt: null });
      }
      online = next;
      scheduleReload();
    });

    realtimeChannel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        // Also reached after an automatic re-join, so reload to drop any
        // change that happened while the socket was down.
        setStatus(browserOffline() ? 'offline' : 'online');
        void realtimeChannel.track({ role, online: true, joined_at: new Date().toISOString() });
        scheduleReload();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        // Supabase Realtime retries the join with backoff; report that state
        // instead of claiming the link is gone for good.
        setStatus(browserOffline() ? 'offline' : 'reconnecting');
      } else if (status === 'CLOSED') {
        setStatus('offline');
      } else {
        setStatus('connecting');
      }
    });

    channel = realtimeChannel;
  }

  return {
    mode: 'supabase',
    get role() {
      return role;
    },
    membership,

    subscribe(onState, onStatus) {
      stateListeners.add(onState);
      if (onStatus) {
        statusListeners.add(onStatus);
        onStatus(browserOffline() ? 'offline' : latest ? 'online' : 'connecting');
      }
      if (latest) onState(latest);

      // The device link and the realtime link are different things. Report
      // the device state at once, so a phone with no signal never shows a
      // live channel.
      const onOffline = () => setStatus('offline');
      const onOnline = () => setStatus('reconnecting');
      if (typeof window !== 'undefined') {
        window.addEventListener('offline', onOffline);
        window.addEventListener('online', onOnline);
      }

      let active = true;
      void (async () => {
        try {
          const userId = await requireUserId();
          role = membership.role;
          await load();
          if (!active) return;
          await openChannel(userId);
        } catch (error) {
          if (!active) return;
          const message = error instanceof Error ? error.message : '';
          setStatus(/sign in|session|jwt|token/i.test(message) ? 'unauthorized' : 'offline');
          console.error('[pit-wall] subscribe failed', error);
        }
      })();

      return () => {
        active = false;
        stateListeners.delete(onState);
        if (onStatus) statusListeners.delete(onStatus);
        if (reloadTimer) clearTimeout(reloadTimer);
        if (typeof window !== 'undefined') {
          window.removeEventListener('offline', onOffline);
          window.removeEventListener('online', onOnline);
        }
        if (channel) {
          const closing = channel;
          channel = null;
          void client().removeChannel(closing);
        }
        stateListeners.clear();
        statusListeners.clear();
      };
    },

    async dispatch(action) {
      const supabase = client();
      const roomId = membership.roomId;
      const actor = membership.role;

      switch (action.type) {
        case 'start_session': {
          await throwing(
            supabase
              .from('race_sessions')
              .insert({
                room_id: roomId,
                status: 'live',
                started_at: new Date().toISOString(),
                lap: 1,
                total_laps: action.totalLaps,
                pit_status: 'none',
                telemetry_source: 'MANUAL',
              })
              .select('id')
              .single(),
          );
          await throwing(
            supabase
              .from('race_events')
              .insert({
                room_id: roomId,
                type: 'session_started',
                actor_role: 'driver',
                message: action.totalLaps
                  ? `Session started. ${action.totalLaps} laps planned.`
                  : 'Session started.',
              })
              .select('id')
              .single(),
          );
          // Column privilege limits this to `status` and `ended_at`.
          await throwing(
            supabase.from('rooms').update({ status: 'live' }).eq('id', roomId).select('id').single(),
          );
          break;
        }
        case 'end_session': {
          const sessionId = latest?.session?.id;
          if (!sessionId) throw new Error('No live session.');
          await throwing(
            supabase
              .from('race_sessions')
              .update({ status: 'finished', ended_at: new Date().toISOString(), updated_at: new Date().toISOString() })
              .eq('id', sessionId)
              .select('id')
              .single(),
          );
          await throwing(
            supabase
              .from('race_events')
              .insert({
                room_id: roomId,
                session_id: sessionId,
                type: 'session_ended',
                actor_role: 'driver',
                message: `Session ended on lap ${latest?.session?.telemetry.lap ?? 'N/A'}.`,
              })
              .select('id')
              .single(),
          );
          await throwing(
            supabase
              .from('rooms')
              .update({ status: 'closed', ended_at: new Date().toISOString() })
              .eq('id', roomId)
              .select('id')
              .single(),
          );
          break;
        }
        case 'telemetry': {
          const session = latest?.session;
          if (!session || session.status !== 'live') throw new Error('No live session.');
          const patch = action.patch;
          const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
          if (patch.lap !== undefined) update.lap = patch.lap;
          if (patch.totalLaps !== undefined) update.total_laps = patch.totalLaps;
          if (patch.position !== undefined) update.position = patch.position;
          if (patch.compound !== undefined) update.compound = patch.compound;
          if (patch.wearPct !== undefined) update.tyre_wear_pct = patch.wearPct;
          if (patch.gapAheadS !== undefined) update.gap_ahead_s = patch.gapAheadS;
          if (patch.gapLeaderS !== undefined) update.gap_leader_s = patch.gapLeaderS;

          const next = { ...session.telemetry, ...patch };
          await throwing(
            supabase.from('race_sessions').update(update).eq('id', session.id).select('id').single(),
          );
          await throwing(
            supabase
              .from('telemetry_snapshots')
              .insert({
                room_id: roomId,
                session_id: session.id,
                source: 'MANUAL',
                lap: next.lap,
                total_laps: next.totalLaps,
                position: next.position,
                compound: next.compound,
                tyre_wear_pct: next.wearPct,
                gap_ahead_s: next.gapAheadS,
                gap_leader_s: next.gapLeaderS,
                recorded_by_role: 'driver',
              })
              .select('id')
              .single(),
          );
          if (patch.compound && patch.compound !== session.telemetry.compound) {
            await throwing(
              supabase
                .from('race_events')
                .insert({
                  room_id: roomId,
                  session_id: session.id,
                  type: 'compound_changed',
                  actor_role: actor,
                  message: `Tyre changed to ${patch.compound} on lap ${next.lap ?? 'N/A'}.`,
                })
                .select('id')
                .single(),
            );
          }
          break;
        }
        // Pit control runs through one checked database function. It sets the
        // status, writes the event and the strategy row in one transaction,
        // and derives the actor role server-side.
        case 'request_pit': {
          if (latest?.session?.status !== 'live') throw new Error('No live session.');
          await throwing(
            supabase.rpc('set_pit_status', {
              p_room_id: roomId,
              p_status: 'requested',
              p_note: action.note?.trim() || null,
            }),
          );
          break;
        }
        case 'record_pit_stop': {
          if (latest?.session?.status !== 'live') throw new Error('No live session.');
          await throwing(
            supabase.rpc('set_pit_status', {
              p_room_id: roomId,
              p_status: 'done',
              p_note: action.note?.trim() || null,
            }),
          );
          break;
        }
        case 'set_pit_status': {
          if (latest?.session?.status !== 'live') throw new Error('No live session.');
          await throwing(
            supabase.rpc('set_pit_status', {
              p_room_id: roomId,
              p_status: action.status,
              p_note: null,
            }),
          );
          break;
        }
        case 'radio': {
          const body = action.text.trim();
          if (!body) throw new Error('Radio message is empty.');
          await throwing(
            supabase
              .from('radio_messages')
              .insert({
                room_id: roomId,
                session_id: latest?.session?.id ?? null,
                sender_role: actor,
                preset: action.preset,
                body,
              })
              .select('id')
              .single(),
          );
          break;
        }
        case 'strategy': {
          // The card and its log line are one operation for the user: if the
          // event write fails, the card must not be reported as logged.
          await throwing(
            supabase
              .from('strategy_recommendations')
              .insert({
                room_id: roomId,
                session_id: latest?.session?.id ?? null,
                author_role: actor,
                action: action.action,
                note: action.note.trim(),
                status: 'open',
              })
              .select('id')
              .single(),
          );
          await throwing(
            supabase
              .from('race_events')
              .insert({
                room_id: roomId,
                session_id: latest?.session?.id ?? null,
                type: 'strategy_logged',
                actor_role: actor,
                message: `Strategy: ${action.action.replace(/_/g, ' ')}${action.note.trim() ? ` — ${action.note.trim()}` : ''}`,
              })
              .select('id')
              .single(),
          );
          break;
        }
        default:
          throw new Error('Unsupported action.');
      }
    },
  };
}
