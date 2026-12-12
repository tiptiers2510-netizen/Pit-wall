/**
 * Runtime mode selection.
 *
 * - `supabase`: NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY are set.
 * - `local`:    no credentials. The app runs on an in-memory server store and
 *               is clearly labelled LOCAL DEV MODE in the UI.
 */

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

export type BackendMode = 'supabase' | 'local';

export const BACKEND_MODE: BackendMode =
  SUPABASE_URL.length > 0 && SUPABASE_ANON_KEY.length > 0 ? 'supabase' : 'local';

export const IS_LOCAL_MODE = BACKEND_MODE === 'local';

export const APP_NAME = 'MONOPOSTO PIT WALL';
export const APP_TAGLINE = 'DRIVER CONNECTED. ENGINEER READY.';

export const STORAGE_KEYS = {
  localMembership: 'mpw:local:membership',
  supabaseMembership: 'mpw:supabase:membership',
  supabaseEmail: 'mpw:supabase:email',
} as const;
