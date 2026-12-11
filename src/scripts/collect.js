// Checkpoint 4: `npm run collect` pulls top and rising Roblox games and saves a snapshot.
//   --no-db    save only the local JSON copy (no Supabase needed)
import { mkdirSync, writeFileSync } from 'node:fs';
import { collectSnapshot } from '../collector/roblox.js';
import { saveLocal, saveToSupabase } from '../collector/store.js';

const noDb = process.argv.includes('--no-db');

async function main() {
  console.log('Collecting Roblox charts...');
  const snapshot = await collectSnapshot({ log: (m) => console.log(`  ${m}`) });

  if (!snapshot.games.length) {
    mkdirSync('data/debug', { recursive: true });
    writeFileSync('data/debug/empty-snapshot.json', JSON.stringify(snapshot, null, 2));
    throw new Error('Got zero games. Roblox may have changed its API; details saved to data/debug/.');
  }

  const file = saveLocal(snapshot);
  console.log(`Saved ${snapshot.games.length} games locally: ${file}`);
  if (snapshot.missingSorts.length) {
    console.log(`Charts not found this run (Roblox may have renamed them): ${snapshot.missingSorts.join(', ')}`);
  }

  if (!noDb) {
    const { getSupabase } = await import('../lib/supabase.js');
    const n = await saveToSupabase(getSupabase(), snapshot);
    console.log(`Saved ${n} rows to Supabase (game_snapshots).`);
  }

  console.log('\nSpot-check these against roblox.com (player counts move fast, so roughly equal is fine):');
  for (const g of snapshot.games.slice(0, 5)) {
    const visits = g.visits === null ? '?' : g.visits.toLocaleString();
    console.log(`  ${g.name}: ${g.playing.toLocaleString()} playing, ${visits} visits`);
    if (g.rootPlaceId) console.log(`    https://www.roblox.com/games/${g.rootPlaceId}`);
  }
}

main().catch((err) => {
  console.error(`❌ ${err.message}`);
  if (/fetch failed|ENOTFOUND|ECONNRESET|ETIMEDOUT/.test(err.message)) {
    console.error('   Could not reach Roblox. Check your internet connection and try again.');
  }
  process.exit(1);
});
