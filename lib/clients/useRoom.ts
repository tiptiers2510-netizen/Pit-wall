'use client';

import { useCallback, useEffect, useState } from 'react';
import type { RoomMembership } from '@/lib/domain/types';
import { clearMembership, loadMembership, saveMembership } from '@/lib/clients/session';
import { usePitWall, type UsePitWallResult } from '@/lib/clients/usePitWall';

export interface UseRoomResult {
  /** False until localStorage has been read (avoids hydration mismatch). */
  ready: boolean;
  membership: RoomMembership | null;
  pit: UsePitWallResult;
  bind: (membership: RoomMembership) => void;
  unbind: () => void;
}

export function useRoom(): UseRoomResult {
  const [membership, setMembership] = useState<RoomMembership | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setMembership(loadMembership());
    setReady(true);
  }, []);

  const pit = usePitWall(membership);

  const bind = useCallback((next: RoomMembership) => {
    saveMembership(next);
    setMembership(next);
  }, []);

  const unbind = useCallback(() => {
    clearMembership();
    setMembership(null);
  }, []);

  return { ready, membership, pit, bind, unbind };
}
