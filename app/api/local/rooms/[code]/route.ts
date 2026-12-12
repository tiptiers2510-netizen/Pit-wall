import { NextResponse } from 'next/server';
import { getSnapshotFor } from '@/lib/local/store';
import { errorResponse, localModeOnly } from '@/lib/local/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  const blocked = localModeOnly();
  if (blocked) return blocked;
  try {
    const { code } = await context.params;
    const token = new URL(request.url).searchParams.get('token') ?? '';
    return NextResponse.json(getSnapshotFor(code, token));
  } catch (error) {
    return errorResponse(error);
  }
}
