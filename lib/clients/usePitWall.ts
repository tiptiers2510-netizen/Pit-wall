'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ConnectionStatus,
  PitWallAction,
  PitWallClient,
  RoomMembership,
  RoomSnapshot,
} from '@/lib/domain/types';
import { buildPitWallClient } from '@/lib/clients';

export interface UsePitWallResult {
  state: RoomSnapshot | null;
  status: ConnectionStatus;
  error: string | null;
  pending: boolean;
  dispatch: (action: PitWallAction) => Promise<void>;
  clearError: () => void;
}

/**
 * Subscribes one client to a room. The membership object is the only input;
 * callers pass `null` while no room is bound.
 */
export function usePitWall(membership: RoomMembership | null): UsePitWallResult {
  const [state, setState] = useState<RoomSnapshot | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const clientRef = useRef<PitWallClient | null>(null);

  const key = membership
    ? `${membership.code}:${membership.role}:${membership.roomId}:${membership.token ?? ''}`
    : null;

  useEffect(() => {
    if (!membership || !key) {
      clientRef.current = null;
      setState(null);
      return;
    }
    setStatus('connecting');
    setError(null);
    const client = buildPitWallClient(membership);
    clientRef.current = client;
    const unsubscribe = client.subscribe(
      (snapshot) => setState(snapshot),
      (next) => setStatus(next),
    );
    return () => {
      unsubscribe();
      clientRef.current = null;
    };
    // `key` fully identifies the membership; `membership` itself is a new
    // object on every render of the caller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const dispatch = useCallback(async (action: PitWallAction) => {
    const client = clientRef.current;
    if (!client) {
      setError('Not connected to a room.');
      return;
    }
    setPending(true);
    setError(null);
    try {
      await client.dispatch(action);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Update failed.');
    } finally {
      setPending(false);
    }
  }, []);

  return useMemo(
    () => ({
      state,
      status,
      error,
      pending,
      dispatch,
      clearError: () => setError(null),
    }),
    [state, status, error, pending, dispatch],
  );
}

/** Re-renders on an interval so relative timestamps stay honest. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
