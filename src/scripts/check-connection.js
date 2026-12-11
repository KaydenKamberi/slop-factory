// Checkpoint 2: connects to Supabase, writes a test row, reads it back, deletes it.
import { getSupabase, unwrap } from '../lib/supabase.js';

async function main() {
  const db = getSupabase();
  const note = `connection check ${new Date().toISOString()}`;

  const inserted = unwrap(
    await db.from('connection_checks').insert({ note }).select().single(),
    'Writing the test row'
  );
  const read = unwrap(
    await db.from('connection_checks').select('*').eq('id', inserted.id).single(),
    'Reading the test row'
  );
  if (read.note !== note) throw new Error('Read back a different row than was written.');
  unwrap(await db.from('connection_checks').delete().eq('id', inserted.id), 'Cleaning up');

  console.log('✅ Supabase connection works: wrote, read and deleted a test row.');
}

main().catch((err) => {
  console.error(`❌ ${err.message}`);
  if (/connection_checks/.test(err.message) || /relation .* does not exist/.test(err.message)) {
    console.error('   Run supabase/migrations/0001_idea_factory.sql in the Supabase SQL Editor first.');
  }
  process.exit(1);
});
