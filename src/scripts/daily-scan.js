// Checkpoint 6: `npm run scan` — the daily scan in one command.
//   --no-db   keep everything local (data/snapshots/ and data/notes/), no Supabase needed
import { mkdirSync, writeFileSync } from 'node:fs';
import { collectSnapshot } from '../collector/roblox.js';
import { saveLocal, loadLocal, saveToSupabase, loadFromSupabase } from '../collector/store.js';
import { runProbes } from '../collector/tiktok-probe.js';
import { runDailyScan, formatNote } from '../scan/daily.js';

const noDb = process.argv.includes('--no-db');

async function main() {
  const db = noDb ? null : (await import('../lib/supabase.js')).getSupabase();

  const deps = {
    collect: () => collectSnapshot({ log: (m) => console.log(`    ${m}`) }),
    saveSnapshot: async (snap) => {
      saveLocal(snap); // backup copy, always
      if (db) await saveToSupabase(db, snap);
    },
    loadSnapshots: () => (db ? loadFromSupabase(db, { sinceDays: 14 }) : loadLocal({ sinceDays: 14 })),
    tiktokUsable: async () => (await runProbes()).anyUsable,
    saveMechanics: async (rows) => {
      if (!db || !rows.length) return;
      const { error } = await db.from('trending_mechanics').upsert(rows, { onConflict: 'as_of,mechanic' });
      if (error) throw new Error(`Saving mechanics failed: ${error.message}`);
    },
    saveNote: async (note) => {
      mkdirSync('data/notes', { recursive: true });
      writeFileSync(`data/notes/${note.note_date}.json`, JSON.stringify(note, null, 2));
      if (!db) return;
      const { error } = await db.from('daily_notes').upsert(note, { onConflict: 'note_date' });
      if (error) throw new Error(`Saving the daily note failed: ${error.message}`);
    },
  };

  const { note } = await runDailyScan(deps, { log: (m) => console.log(m) });
  console.log(`\n${formatNote(note)}`);
  console.log(`\n✅ Daily note saved${db ? ' to Supabase (daily_notes)' : ''} and to data/notes/${note.note_date}.json`);
}

main().catch((err) => {
  console.error(`❌ ${err.message}`);
  if (/fetch failed|ENOTFOUND|ECONNRESET|ETIMEDOUT/.test(err.message)) {
    console.error('   Could not reach Roblox. Check your internet connection and try again.');
  }
  process.exit(1);
});
