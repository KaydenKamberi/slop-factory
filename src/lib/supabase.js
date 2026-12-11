import { createClient } from '@supabase/supabase-js';
import { loadEnv } from './env.js';

let client;

/** One shared Supabase client using the service role key (server-side only). */
export function getSupabase() {
  if (!client) {
    const { supabaseUrl, supabaseServiceKey } = loadEnv();
    client = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

/** Throws a readable error if a Supabase call failed. */
export function unwrap({ data, error }, what) {
  if (error) throw new Error(`${what} failed: ${error.message}`);
  return data;
}
