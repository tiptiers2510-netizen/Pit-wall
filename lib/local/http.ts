import { NextResponse } from 'next/server';
import { LocalApiError } from './store';
import { BACKEND_MODE } from '@/lib/config';

export function localModeOnly(): NextResponse | null {
  if (BACKEND_MODE !== 'local') {
    return NextResponse.json(
      { error: 'Local dev backend is disabled because Supabase is configured.' },
      { status: 404 },
    );
  }
  return null;
}

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof LocalApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error('[pit-wall] local backend error', error);
  return NextResponse.json({ error: 'Unexpected server error.' }, { status: 500 });
}
