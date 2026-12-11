// Checkpoint 3: inserts, reads and deletes a sample row in every table.
import { getSupabase, unwrap } from '../lib/supabase.js';
import { sampleRows } from '../lib/samples.js';

async function main() {
  const db = getSupabase();
  let failures = 0;

  for (const [table, row] of Object.entries(sampleRows())) {
    try {
      const inserted = unwrap(await db.from(table).insert(row).select().single(), `${table}: insert`);
      const read = unwrap(await db.from(table).select('*').eq('id', inserted.id).single(), `${table}: read`);
      for (const key of Object.keys(row)) {
        if (JSON.stringify(read[key]) !== JSON.stringify(row[key])) {
          throw new Error(`${table}: column ${key} came back different`);
        }
      }
      unwrap(await db.from(table).delete().eq('id', inserted.id), `${table}: delete`);
      const gone = unwrap(await db.from(table).select('id').eq('id', inserted.id), `${table}: re-read`);
      if (gone.length) throw new Error(`${table}: row was not deleted`);
      console.log(`✅ ${table}`);
    } catch (err) {
      failures++;
      console.error(`❌ ${err.message}`);
    }
  }

  if (failures) {
    console.error(`\n${failures} table(s) failed. Did you run supabase/migrations/0001_idea_factory.sql?`);
    process.exit(1);
  }
  console.log('\nAll tables work: insert, read and delete.');
}

main().catch((err) => {
  console.error(`❌ ${err.message}`);
  process.exit(1);
});
