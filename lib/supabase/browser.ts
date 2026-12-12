'use client';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/config';

let client: SupabaseClient | null = null;

/**
 * Browser Supabase client. The anon key is the only key used here; all access
 * is governed by Row Level Security. No service-role key is ever shipped.
 */
export function getSupabaseBrowserClient(): SupabaseClient {
  if (client) return client;
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error('Supabase environment variables are not configured.');
  }
  client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
    realtime: { params: { eventsPerSecond: 10 } },
  });

  // Private channels are authorised by the access token. Realtime keeps the
  // token it was given, so a refreshed token must be pushed again or the
  // channel is rejected after the first hour.
  client.auth.onAuthStateChange((event, session) => {
    if (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') {
      const token = session?.access_token;
      if (token) client?.realtime.setAuth(token);
    }
  });

  return client;
}
