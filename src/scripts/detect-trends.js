// Checkpoint 5: `npm run trends` compares saved snapshots and prints what's rising.
//   --local   read snapshots from data/snapshots/ instead of Supabase
//   --save    also write today's mechanic counts to the trending_mechanics table
//   --days=N  how many days of snapshots to load (default 14)
import { detectTrends, formatReport, toMechanicRows } from '../trends/detector.js';
import { loadLocal, loadFromSupabase } from '../collector/store.js';

const args = process.argv.slice(2);
const local = args.includes('--local');
const save = args.includes('--save');
const days = Number(args.find((a) => a.startsWith('--days='))?.split('=')[1] ?? 14);

async function main() {
  let db;
  if (!local || save) db = (await import('../lib/supabase.js')).getSupabase();
  const snapshots = local ? loadLocal({ sinceDays: days }) : await loadFromSupabase(db, { sinceDays: days });
  const result = detectTrends(snapshots);
  console.log(formatReport(result));

  if (save) {
    const { error } = await db
      .from('trending_mechanics')
      .upsert(toMechanicRows(result), { onConflict: 'as_of,mechanic' });
    if (error) throw new Error(`Saving mechanics failed: ${error.message}`);
    console.log('\nSaved mechanic counts to trending_mechanics.');
  }
}

main().catch((err) => {
  console.error(`❌ ${err.message}`);
  process.exit(1);
});
