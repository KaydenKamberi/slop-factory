// Checkpoint 8: `npm run briefs` — writes this week's game briefs.
//   --dry-run          write and check briefs, print them, save nothing
//   --from-file=PATH   use a draft JSON file instead of calling Claude Code
//   --context          only print this week's context JSON (for writing briefs by hand)
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { getSupabase } from '../lib/supabase.js';
import { runWeeklyBriefs, claudeCodeWriter } from '../briefs/weekly.js';
import { buildWeeklyContext } from '../briefs/context.js';
import { localDate } from '../scan/daily.js';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const contextOnly = args.includes('--context');
const fromFile = args.find((a) => a.startsWith('--from-file='))?.split('=').slice(1).join('=');

async function main() {
  const db = getSupabase();
  const since = localDate(new Date(Date.now() - 7 * 864e5));

  const loadNotes = async () => {
    const { data, error } = await db.from('daily_notes').select('*').gt('note_date', since).order('note_date');
    if (error) throw new Error(`Loading daily notes failed: ${error.message}`);
    return data;
  };
  const countBuilt = async () => {
    const { count, error } = await db.from('briefs').select('id', { count: 'exact', head: true }).eq('status', 'built');
    if (error) throw new Error(`Counting built games failed: ${error.message}`);
    return count ?? 0;
  };

  if (contextOnly) {
    console.log(JSON.stringify(buildWeeklyContext(await loadNotes(), { builtCount: await countBuilt() }), null, 2));
    return;
  }

  const deps = {
    loadNotes,
    countBuilt,
    write: fromFile ? async () => readFileSync(fromFile, 'utf8') : claudeCodeWriter(),
    saveBriefs: async (week, rows) => {
      if (dryRun) return;
      const del = await db.from('briefs').delete().eq('week_of', week).eq('status', 'pending');
      if (del.error) throw new Error(`Clearing old pending briefs failed: ${del.error.message}`);
      const ins = await db.from('briefs').insert(rows);
      if (ins.error) throw new Error(`Saving briefs failed: ${ins.error.message}`);
    },
    saveReport: async (row) => {
      if (dryRun) return;
      const { error } = await db.from('weekly_reports').upsert(row, { onConflict: 'week_of' });
      if (error) throw new Error(`Saving the weekly report failed: ${error.message}`);
    },
  };

  const { briefs, report, attempts } = await runWeeklyBriefs(deps, { log: (m) => console.log(m) });
  mkdirSync('data/briefs', { recursive: true });
  writeFileSync(`data/briefs/${report.week_of}.json`, JSON.stringify({ briefs, report }, null, 2));

  console.log(`\n${briefs.length} briefs passed the checks (attempt ${attempts}):\n`);
  for (const b of briefs) {
    console.log(`■ ${b.title} [${b.complexity}]`);
    console.log(`  Theme: ${b.theme}`);
    console.log(`  Loop: ${b.core_loop}`);
    console.log(`  Twist: ${b.twist}`);
    console.log(`  Templates: ${b.templates.join(', ')}`);
    for (const e of b.evidence) console.log(`  • ${e.claim}${e.game ? ` (${e.game})` : ''}`);
    console.log('');
  }
  console.log('Big games worth a look:');
  for (const g of report.big_games) console.log(`  ${g.name} (${g.genre}): ~${g.avgPlaying.toLocaleString('en-US')} playing on average`);
  console.log(dryRun ? '\nDry run: nothing saved.' : '\n✅ Saved as pending. Approve or reject them at the Tower.');
}

main().catch((err) => {
  console.error(`❌ ${err.message}`);
  process.exit(1);
});
