// Vercel entry point: the whole Tower runs as this one function (see vercel.json).
// Needs SUPABASE_URL, SUPABASE_SERVICE_KEY and TOWER_PASSWORD in the Vercel project's
// Environment Variables. Without a password it refuses to serve anything.
import { towerHandler } from '../src/tower/server.js';
import { supabaseStore } from '../src/tower/stores.js';
import { authFromEnv } from '../src/tower/auth.js';
import { getSupabase } from '../src/lib/supabase.js';

let handler;
let setupError;

function setup() {
  const auth = authFromEnv();
  if (!auth) throw new Error('TOWER_PASSWORD is not set in Vercel, so the Tower stays locked.');
  return towerHandler({ store: supabaseStore(getSupabase()), auth, log: (m) => console.log(m) });
}

export default async function tower(req, res) {
  if (!handler && !setupError) {
    try {
      handler = setup();
    } catch (err) {
      setupError = err;
    }
  }
  if (setupError) {
    console.error(setupError.message);
    res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
    return res.end(`The Tower isn't set up yet: ${setupError.message}`);
  }
  return handler(req, res);
}
