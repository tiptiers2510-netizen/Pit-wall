'use client';

import type {
  ConnectionStatus,
  PitWallAction,
  PitWallClient,
  Role,
  RoomMembership,
  RoomSnapshot,
} from '@/lib/domain/types';

interface RoomResponse {
  roomId: string;
  code: string;
  token: string;
  role: Role;
}

async function readError(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  if (body && typeof body === 'object' && typeof (body as { error?: unknown }).error === 'string') {
    return (body as { error: string }).error;
  }
  return `Request failed (${response.status}).`;
}

export async function createLocalRoom(): Promise<RoomMembership> {
  const response = await fetch('/api/local/rooms', { method: 'POST' });
  if (!response.ok) throw new Error(await readError(response));
  const data = (await response.json()) as RoomResponse;
  return { roomId: data.roomId, code: data.code, role: data.role, token: data.token };
}

export async function joinLocalRoom(code: string): Promise<RoomMembership> {
  const response = await fetch('/api/local/rooms/join', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  if (!response.ok) throw new Error(await readError(response));
  const data = (await response.json()) as RoomResponse;
  return { roomId: data.roomId, code: data.code, role: data.role, token: data.token };
}

export function createLocalPitWallClient(membership: RoomMembership): PitWallClient {
  const stateListeners = new Set<(snapshot: RoomSnapshot) => void>();
  const statusListeners = new Set<(status: ConnectionStatus) => void>();
  let source: EventSource | null = null;
  let latest: RoomSnapshot | null = null;
  let currentStatus: ConnectionStatus = 'connecting';

  const emit = (snapshot: RoomSnapshot) => {
    latest = snapshot;
    for (const listener of stateListeners) listener(snapshot);
  };

  const setStatus = (status: ConnectionStatus) => {
    currentStatus = status;
    for (const listener of statusListeners) listener(status);
  };

  const openStream = () => {
    if (source) return;
    const params = new URLSearchParams({ token: membership.token ?? '' });
    const eventSource = new EventSource(
      `/api/local/rooms/${encodeURIComponent(membership.code)}/stream?${params.toString()}`,
    );
    source = eventSource;

    eventSource.addEventListener('state', (event) => {
      const message = event as MessageEvent<string>;
      try {
        emit(JSON.parse(message.data) as RoomSnapshot);
        setStatus('online');
      } catch {
        /* ignore malformed frame, next frame will correct it */
      }
    });
    eventSource.onopen = () => setStatus('online');
    eventSource.onerror = () => setStatus('offline');
  };

  const closeStream = () => {
    source?.close();
    source = null;
    setStatus('offline');
  };

  return {
    mode: 'local',
    role: membership.role,
    membership,

    subscribe(onState, onStatus) {
      stateListeners.add(onState);
      if (onStatus) {
        statusListeners.add(onStatus);
        onStatus(currentStatus);
      }
      if (latest) onState(latest);
      openStream();

      let active = true;
      return () => {
        if (!active) return;
        active = false;
        stateListeners.delete(onState);
        if (onStatus) statusListeners.delete(onStatus);
        if (stateListeners.size === 0) closeStream();
      };
    },

    async dispatch(action: PitWallAction) {
      const response = await fetch(
        `/api/local/rooms/${encodeURIComponent(membership.code)}/actions`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: membership.token, action }),
        },
      );
      if (!response.ok) throw new Error(await readError(response));
      emit((await response.json()) as RoomSnapshot);
    },
  };
}
