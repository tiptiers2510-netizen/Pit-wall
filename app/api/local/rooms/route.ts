import { NextResponse } from 'next/server';
import { createRoom } from '@/lib/local/store';
import { errorResponse, localModeOnly } from '@/lib/local/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  const blocked = localModeOnly();
  if (blocked) return blocked;
  try {
    const { room, token } = createRoom();
    return NextResponse.json({ roomId: room.id, code: room.code, token, role: 'driver' });
  } catch (error) {
    return errorResponse(error);
  }
}
