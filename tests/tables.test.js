// Checkpoint 3 (offline): runs the real migration on a local Postgres (PGlite) and
// inserts, reads and deletes the sample row in every table.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { sampleRows, TABLES } from '../src/lib/samples.js';

const sql = readFileSync(new URL('../supabase/migrations/0001_idea_factory.sql', import.meta.url), 'utf8');
let db;

before(async () => {
  db = new PGlite();
  await db.exec(sql);
  await db.exec(sql); // running it twice must be safe
});

function toParam(v) {
  if (Array.isArray(v) && v.every((x) => typeof x === 'string')) return v; // text[]
  if (v && typeof v === 'object') return JSON.stringify(v); // jsonb
  return v;
}

for (const table of TABLES) {
  test(`${table}: insert, read, delete`, async () => {
    const row = sampleRows()[table];
    const cols = Object.keys(row);
    const params = cols.map((c) => toParam(row[c]));
    const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
    const ins = await db.query(
      `insert into ${table} (${cols.join(', ')}) values (${placeholders}) returning id`,
      params
    );
    const id = ins.rows[0].id;
    const read = await db.query(`select * from ${table} where id = $1`, [id]);
    assert.equal(read.rows.length, 1);
    for (const c of cols) {
      const got = read.rows[0][c];
      const want = row[c];
      if (got instanceof Date) assert.equal(got.toISOString().slice(0, 10), want);
      else assert.deepEqual(typeof got === 'bigint' ? Number(got) : got, want, `column ${c}`);
    }
    await db.query(`delete from ${table} where id = $1`, [id]);
    const after = await db.query(`select id from ${table} where id = $1`, [id]);
    assert.equal(after.rows.length, 0);
  });
}

test('every table has row level security on', async () => {
  const res = await db.query(
    `select relname, relrowsecurity from pg_class where relname = any($1)`,
    [TABLES]
  );
  assert.equal(res.rows.length, TABLES.length);
  for (const r of res.rows) assert.equal(r.relrowsecurity, true, r.relname);
});

test('briefs reject a made-up complexity or status', async () => {
  const base = `insert into briefs (week_of, title, theme, core_loop, twist, complexity, status)
                values ('2026-12-14', 't', 't', 'loop', 'twist', $1, $2)`;
  await assert.rejects(db.query(base, ['Huge', 'pending']));
  await assert.rejects(db.query(base, ['Low', 'maybe']));
});

test('handoffs reject an unknown stage', async () => {
  await assert.rejects(db.query(`insert into handoffs (game, stage) values ('g', 'marketing')`));
});

test('game snapshots reject negative player counts', async () => {
  await assert.rejects(
    db.query(
      `insert into game_snapshots (run_id, universe_id, name, playing) values (gen_random_uuid(), 1, 'x', -5)`
    )
  );
});
