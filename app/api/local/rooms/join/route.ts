import { NextResponse } from 'next/server';
import { joinRoom } from '@/lib/local/store';
import { errorResponse, localModeOnly } from '@/lib/local/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const blocked = localModeOnly();
  if (blocked) return blocked;
  try {
    const body: unknown = await request.json().catch(() => null);
    const code = body && typeof body === 'object' ? (body as { code?: unknown }).code : undefined;
    const { room, token } = joinRoom(code);
    return NextResponse.json({ roomId: room.id, code: room.code, token, role: 'engineer' });
  } catch (error) {
    return errorResponse(error);
  }
}
