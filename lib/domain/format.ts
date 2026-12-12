import type { Compound, PitStatus, RoomLifecycle } from './types';

export const NA = 'N/A';

export function formatInt(value: number | null | undefined): string {
  return value === null || value === undefined || Number.isNaN(value) ? NA : String(value);
}

export function formatWear(value: number | null | undefined): string {
  return value === null || value === undefined || Number.isNaN(value)
    ? NA
    : `${Math.round(value)}%`;
}

export function formatGap(value: number | null | undefined, leader = false): string {
  if (value === null || value === undefined || Number.isNaN(value)) return NA;
  if (value <= 0) return leader ? 'LEADER' : 'IN RANGE';
  return `+${value.toFixed(1)}`;
}

export function formatClock(iso: string | null | undefined): string {
  if (!iso) return NA;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return NA;
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function formatShortTime(iso: string | null | undefined): string {
  if (!iso) return NA;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return NA;
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function formatAgo(iso: string | null | undefined, nowMs = Date.now()): string {
  if (!iso) return NA;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return NA;
  const seconds = Math.max(0, Math.round((nowMs - then) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s ago`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m ago`;
}

export type Tone = 'ok' | 'caution' | 'critical' | 'neutral';

export function wearTone(wear: number | null | undefined): Tone {
  if (wear === null || wear === undefined) return 'neutral';
  if (wear >= 80) return 'critical';
  if (wear >= 50) return 'caution';
  return 'ok';
}

export function lifecycleLabel(lifecycle: RoomLifecycle): string {
  switch (lifecycle) {
    case 'waiting':
      return 'WAITING FOR LINK';
    case 'ready':
      return 'LINK READY';
    case 'live':
      return 'SESSION LIVE';
    case 'ended':
      return 'SESSION ENDED';
    default:
      return 'UNKNOWN';
  }
}

export function pitLabel(status: PitStatus): string {
  switch (status) {
    case 'requested':
      return 'PIT REQUESTED';
    case 'in_pit':
      return 'IN PIT LANE';
    case 'done':
      return 'PIT COMPLETE';
    default:
      return 'NO PIT';
  }
}

export function compoundShort(compound: Compound | null): string {
  if (!compound) return NA;
  return compound === 'INTERMEDIATE' ? 'INT' : compound === 'MEDIUM' ? 'MED' : compound;
}
