// Checkpoint 10: `npm run tower` opens Slop Factory HQ at http://127.0.0.1:4321
//   --demo       use made-up sample data (no Supabase needed)
//   --port=N     use another port
//   --login      ask for TOWER_PASSWORD from .env, like the online (Vercel) Tower does
import { createTowerServer } from '../tower/server.js';
import { memoryStore, supabaseStore } from '../tower/stores.js';
import { demoSeed } from '../tower/demo.js';
import { authFromEnv } from '../tower/auth.js';

const args = process.argv.slice(2);
const demo = args.includes('--demo');
const port = Number(args.find((a) => a.startsWith('--port='))?.split('=')[1] ?? 4321);

const store = demo
  ? memoryStore(demoSeed())
  : supabaseStore((await import('../lib/supabase.js')).getSupabase());

if (args.includes('--login')) await import('dotenv/config');
const auth = args.includes('--login') ? authFromEnv() : null;
if (args.includes('--login') && !auth) {
  console.error('Set TOWER_PASSWORD in .env (12+ characters) to use --login.');
  process.exit(1);
}

createTowerServer({ store, auth, log: (m) => console.log(m) }).listen(port, '127.0.0.1', () => {
  console.log(`🗼 Slop Factory HQ is open: http://127.0.0.1:${port}${demo ? '  (demo data)' : ''}`);
  console.log('   Click the Tower to see the daily brief. Press Ctrl+C to close.');
});
