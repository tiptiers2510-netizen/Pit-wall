import { attachListener, getRoomForToken, touch } from '@/lib/local/store';
import { errorResponse, localModeOnly } from '@/lib/local/http';
import type { RoomSnapshot } from '@/lib/domain/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Server-Sent Events stream for LOCAL DEV MODE.
 * One long-lived connection per client — no polling.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  const blocked = localModeOnly();
  if (blocked) return blocked;

  let room;
  let role;
  try {
    const { code } = await context.params;
    const token = new URL(request.url).searchParams.get('token') ?? '';
    const resolved = getRoomForToken(code, token);
    room = resolved.room;
    role = resolved.role;
  } catch (error) {
    const response = errorResponse(error);
    return new Response(response.body, {
      status: response.status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const encoder = new TextEncoder();
  let detach: () => void = () => {};
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const write = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      const send = (snapshot: RoomSnapshot) => {
        write(`event: state\ndata: ${JSON.stringify(snapshot)}\n\n`);
      };

      write('retry: 2000\n\n');
      detach = attachListener(room, role, send);

      heartbeat = setInterval(() => {
        touch(room);
        write(': ping\n\n');
      }, 15000);
    },
    cancel() {
      closed = true;
      if (heartbeat) clearInterval(heartbeat);
      detach();
    },
  });

  request.signal.addEventListener('abort', () => {
    closed = true;
    if (heartbeat) clearInterval(heartbeat);
    detach();
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
