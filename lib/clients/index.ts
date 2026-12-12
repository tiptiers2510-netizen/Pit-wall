'use client';

import { BACKEND_MODE, type BackendMode } from '@/lib/config';
import type { PitWallClient, RoomMembership } from '@/lib/domain/types';
import {
  createLocalPitWallClient,
  createLocalRoom,
  joinLocalRoom,
} from '@/lib/clients/local';
import {
  createSupabasePitWallClient,
  createSupabaseRoom,
  joinSupabaseRoom,
} from '@/lib/clients/supabase';

export const mode: BackendMode = BACKEND_MODE;

export async function createRoom(): Promise<RoomMembership> {
  return BACKEND_MODE === 'supabase' ? createSupabaseRoom() : createLocalRoom();
}

export async function joinRoom(code: string): Promise<RoomMembership> {
  return BACKEND_MODE === 'supabase' ? joinSupabaseRoom(code) : joinLocalRoom(code);
}

export function buildPitWallClient(membership: RoomMembership): PitWallClient {
  return BACKEND_MODE === 'supabase'
    ? createSupabasePitWallClient(membership)
    : createLocalPitWallClient(membership);
}
