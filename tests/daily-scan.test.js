// Checkpoint 6 (offline): runs the whole daily scan with a fake collector and an
// in-memory store, then checks the note is short, complete and fits the real table.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { runDailyScan, buildDailyNote, localDate, formatNote } from '../src/scan/daily.js';
import { detectTrends } from '../src/trends/detector.js';

const game = (universeId, name, playing, extra = {}) => ({
  universeId, rootPlaceId: universeId * 10, name, playing, visits: playing * 1000, genre: 'Simulation', sorts: [], ...extra,
});
const yesterday = {
  runId: 'y', capturedAt: '2026-12-11T04:00:00.000Z',
  games: [game(1, 'Deep Sea Fishing Sim', 900), game(2, 'Mega Tycoon', 6000), game(3, 'Big Steady Game', 100000, { genre: 'Roleplay' })],
};
const today = {
  runId: 't', capturedAt: '2026-12-12T04:00:00.000Z', // = Dec 11, 8pm in San Diego
  games: [
    game(1, 'Deep Sea Fishing Sim', 2400, { sorts: ['up-and-coming'] }), game(2, 'Mega Tycoon', 3000),
    game(3, 'Big Steady Game', 99000, { genre: 'Roleplay' }), game(5, 'Lake Fishing Frenzy', 3500),
  ],
};

function memoryDeps({ stored = [yesterday], collected = today, tiktok = false } = {}) {
  const saved = { snapshots: [...stored], notes: [], mechanics: [] };
  return {
    saved,
    deps: {
      collect: async () => collected,
      saveSnapshot: async (s) => saved.snapshots.push(s),
      loadSnapshots: async () => saved.snapshots,
      saveNote: async (n) => saved.notes.push(n),
      saveMechanics: async (rows) => saved.mechanics.push(...rows),
      tiktokUsable: async () => tiktok,
    },
  };
}

test('one run: saves the snapshot, mechanics and a complete note', async () => {
  const { deps, saved } = memoryDeps();
  const { note } = await runDailyScan(deps, { now: new Date(today.capturedAt) });

  assert.equal(saved.snapshots.length, 2);
  assert.equal(saved.notes.length, 1);
  assert.ok(saved.mechanics.some((m) => m.mechanic === 'fishing' && m.rising_count === 2));

  assert.equal(note.note_date, '2026-12-11', 'local San Diego date, not UTC');
  for (const key of ['note_date', 'summary', 'top_games', 'rising_games', 'mechanics', 'sources']) {
    assert.ok(note[key] !== undefined, `note has ${key}`);
  }
  assert.equal(note.top_games[0].name, 'Big Steady Game', 'top games are any genre');
  assert.equal(note.top_games[0].genre, 'Roleplay');
  assert.deepEqual(note.rising_games.map((g) => g.name).sort(), ['Deep Sea Fishing Sim', 'Lake Fishing Frenzy']);
  for (const g of note.rising_games) {
    assert.ok(g.evidence.length, `${g.name} carries evidence`);
    assert.match(g.url, /^https:\/\/www\.roblox\.com\/games\/\d+$/);
  }
  assert.deepEqual([note.sources.roblox, note.sources.tiktok], [true, false]);
  assert.equal(note.sources.falling_count, 1);
});

test('summary is short and says what matters', async () => {
  const { deps } = memoryDeps();
  const { note } = await runDailyScan(deps, { now: new Date(today.capturedAt) });
  assert.ok(note.summary.length < 500, `summary is ${note.summary.length} chars`);
  assert.match(note.summary, /2 games rising, led by/);
  assert.match(note.summary, /Spreading: fishing \(2 rising\)/);
  assert.match(note.summary, /Biggest game overall: Big Steady Game/);
  assert.match(note.summary, /Roblox data only/);
  assert.match(formatNote(note), /Daily note for 2026-12-11/);
});

test('first ever scan still writes a useful note', async () => {
  const { deps } = memoryDeps({ stored: [] });
  const { note } = await runDailyScan(deps, { now: new Date(today.capturedAt) });
  assert.match(note.summary, /^First scan/);
  assert.equal(note.rising_games.length, 0);
  assert.equal(note.top_games.length, 4);
});

test('a TikTok source shows up when the probe says it works', async () => {
  const { deps } = memoryDeps({ tiktok: true });
  const { note } = await runDailyScan(deps);
  assert.equal(note.sources.tiktok, true);
  assert.doesNotMatch(note.summary, /Roblox data only/);
});

test('a broken TikTok probe does not stop the scan', async () => {
  const { deps } = memoryDeps();
  deps.tiktokUsable = async () => { throw new Error('blocked'); };
  const { note } = await runDailyScan(deps);
  assert.equal(note.sources.tiktok, false);
});

test('zero games: stops before writing a note', async () => {
  const { deps, saved } = memoryDeps({ collected: { runId: 'z', capturedAt: today.capturedAt, games: [] } });
  await assert.rejects(runDailyScan(deps), /zero games/);
  assert.equal(saved.notes.length, 0);
});

test('local date handles the evening UTC rollover', () => {
  assert.equal(localDate(new Date('2026-12-12T07:59:00Z')), '2026-12-11');
  assert.equal(localDate(new Date('2026-12-12T08:00:00Z')), '2026-12-12');
});

test('the note fits the real daily_notes table, and a rerun replaces it', async () => {
  const db = new PGlite();
  await db.exec(readFileSync(new URL('../supabase/migrations/0001_idea_factory.sql', import.meta.url), 'utf8'));
  const note = buildDailyNote(detectTrends([yesterday, today]), { sources: { roblox: true, tiktok: false }, now: new Date(today.capturedAt) });
  const upsert = `insert into daily_notes (note_date, summary, top_games, rising_games, mechanics, sources)
                  values ($1, $2, $3, $4, $5, $6)
                  on conflict (note_date) do update set summary = excluded.summary, top_games = excluded.top_games,
                    rising_games = excluded.rising_games, mechanics = excluded.mechanics, sources = excluded.sources`;
  const params = (n) => [n.note_date, n.summary, JSON.stringify(n.top_games), JSON.stringify(n.rising_games), JSON.stringify(n.mechanics), JSON.stringify(n.sources)];
  await db.query(upsert, params(note));
  await db.query(upsert, params({ ...note, summary: 'second run' }));
  const rows = (await db.query('select summary, rising_games from daily_notes')).rows;
  assert.equal(rows.length, 1, 'one note per day');
  assert.equal(rows[0].summary, 'second run');
  assert.equal(rows[0].rising_games.length, 2);
});
