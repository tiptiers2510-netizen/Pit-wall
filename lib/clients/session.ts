'use client';

import { BACKEND_MODE, STORAGE_KEYS } from '@/lib/config';
import type { RoomMembership } from '@/lib/domain/types';

function storageKey(): string {
  return BACKEND_MODE === 'supabase'
    ? STORAGE_KEYS.supabaseMembership
    : STORAGE_KEYS.localMembership;
}

export function loadMembership(): RoomMembership | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey());
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const value = parsed as Partial<RoomMembership>;
    if (
      typeof value.code !== 'string' ||
      typeof value.roomId !== 'string' ||
      (value.role !== 'driver' && value.role !== 'engineer')
    ) {
      return null;
    }
    return {
      code: value.code,
      roomId: value.roomId,
      role: value.role,
      token: typeof value.token === 'string' ? value.token : undefined,
    };
  } catch {
    return null;
  }
}

export function saveMembership(membership: RoomMembership): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(storageKey(), JSON.stringify(membership));
}

export function clearMembership(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(storageKey());
}
