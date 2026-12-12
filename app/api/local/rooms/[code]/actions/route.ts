import { NextResponse } from 'next/server';
import { applyAction } from '@/lib/local/store';
import { errorResponse, localModeOnly } from '@/lib/local/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  const blocked = localModeOnly();
  if (blocked) return blocked;
  try {
    const { code } = await context.params;
    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Request body is invalid.' }, { status: 400 });
    }
    const { token, action } = body as { token?: unknown; action?: unknown };
    return NextResponse.json(applyAction(code, token, action));
  } catch (error) {
    return errorResponse(error);
  }
}
