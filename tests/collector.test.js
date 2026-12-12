// Checkpoint 4 (offline): runs the collector against saved fake Roblox responses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  collectSnapshot, snapshotToRows, rowsToSnapshots, normaliseExploreGame, getJson, rateLimitWait, config,
} from '../src/collector/roblox.js';
import { saveLocal, loadLocal, loadFromSupabase } from '../src/collector/store.js';
import { runProbes } from '../src/collector/tiktok-probe.js';

config.delayMs = 1; // no waiting on retries in tests
config.rateLimitMs = 1;

const g = (id, name, players) => ({
  universeId: id, rootPlaceId: id * 10, name, playerCount: players, totalUpVotes: 900, totalDownVotes: 100,
});

const GET_SORTS = {
  sorts: [
    { sortId: 'top-trending', sortDisplayName: 'Trending', contentType: 'Games', games: [g(1, 'Fish It Simulator', 50000)] },
    { contentType: 'Filters', sortId: 'filters', filters: [] },
    { sortId: 'up-and-coming', sortDisplayName: 'Up-and-Coming', contentType: 'Games', games: [g(3, 'Pet Merge', 900)] },
    { sortId: 'top-playing-now', sortDisplayName: 'Top Playing Now', contentType: 'Games', games: [g(2, 'Grow a Garden', 200000)] },
  ],
  nextSortsPageToken: '',
};

const CONTENT = {
  'top-trending': [
    { games: [g(1, 'Fish It Simulator', 50000), g(3, 'Pet Merge', 900)], nextPageToken: 'p2' },
    { games: [g(4, 'Lifting Legends', 4000)], nextPageToken: '' },
  ],
  'top-playing-now': [{ games: [g(2, 'Grow a Garden', 200000), g(1, 'Fish It Simulator', 50000)] }],
  // up-and-coming full list always errors: collector should fall back to the preview
};

const DETAILS = {
  1: { genre_l1: 'Simulation', visits: 12_000_000, playing: 51000, description: 'Catch rare fish!' },
  2: { genre_l1: 'Simulation', visits: 900_000_000, playing: 210000, description: 'Plant and grow' },
  3: { genre: 'All', visits: 50_000, playing: 950, description: 'Merge pets' },
  4: { genre_l1: 'Sports', visits: 3_000_000, playing: 4100, description: 'Lift to get strong' },
};

function fakeFetch(calls = []) {
  const pageIdx = {};
  return async (url) => {
    calls.push(url);
    const u = new URL(url);
    const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body, text: async () => JSON.stringify(body) });
    if (u.pathname.endsWith('/get-sorts')) return json(GET_SORTS);
    if (u.pathname.endsWith('/get-sort-content')) {
      const id = u.searchParams.get('sortId');
      if (!CONTENT[id]) return json({ errors: [] }, 500);
      const i = u.searchParams.get('pageToken') ? 1 : 0;
      pageIdx[id] = i;
      return json(CONTENT[id][i]);
    }
    if (u.hostname === 'games.roblox.com') {
      const ids = u.searchParams.get('universeIds').split(',').map(Number);
      assert.ok(ids.length <= 50, 'games API batch must be 50 or fewer');
      return json({
        data: ids.filter((id) => DETAILS[id]).map((id) => ({
          id, rootPlaceId: id * 10, name: `Detail name ${id}`, creator: { name: 'Someone' },
          favoritedCount: 10, created: '2026-11-01T00:00:00Z', updated: '2026-12-10T00:00:00Z', ...DETAILS[id],
        })),
      });
    }
    throw new Error(`unexpected url ${url}`);
  };
}

test('collects, merges charts and adds details', async () => {
  const calls = [];
  const snap = await collectSnapshot({ fetchFn: fakeFetch(calls), now: new Date('2026-12-11T12:00:00Z') });

  assert.equal(snap.games.length, 4);
  assert.deepEqual(snap.chartsUsed, ['top-trending', 'up-and-coming', 'top-playing-now']);
  assert.ok(snap.missingSorts.includes('top-earning'));

  const fish = snap.games.find((x) => x.universeId === 1);
  assert.deepEqual(fish.sorts.sort(), ['top-playing-now', 'top-trending']);
  assert.equal(fish.bestRank, 1);
  assert.equal(fish.playing, 51000, 'exact count from Games API wins over chart preview');
  assert.equal(fish.visits, 12_000_000);
  assert.equal(fish.genre, 'Simulation');

  const pet = snap.games.find((x) => x.universeId === 3);
  assert.deepEqual(pet.sorts.sort(), ['top-trending', 'up-and-coming'], 'fell back to preview for up-and-coming');
  assert.equal(pet.genre, 'All');

  assert.ok(snap.games.find((x) => x.universeId === 4), 'second page of a chart is followed');
  assert.equal(snap.games[0].universeId, 2, 'sorted by players, biggest first');
  assert.equal(calls.filter((c) => c.includes('games.roblox.com')).length, 1);
});

test('retries on 429 then succeeds', async () => {
  let n = 0;
  const fetchFn = async () => (++n < 3
    ? { ok: false, status: 429, json: async () => ({}) }
    : { ok: true, status: 200, json: async () => ({ fine: true }) });
  assert.deepEqual(await getJson('https://x.test', { fetchFn }), { fine: true });
  assert.equal(n, 3);
});

test('does not retry a 404', async () => {
  let n = 0;
  const fetchFn = async () => { n++; return { ok: false, status: 404, json: async () => ({}) }; };
  await assert.rejects(getJson('https://x.test', { fetchFn }), /404/);
  assert.equal(n, 1);
});

test('skips games with no id and copes with renamed fields', () => {
  assert.equal(normaliseExploreGame({ name: 'no id' }), null);
  const n = normaliseExploreGame({ id: '55', placeId: '66', title: 'Alt', playing: '12' });
  assert.deepEqual([n.universeId, n.rootPlaceId, n.name, n.playing], [55, 66, 'Alt', 12]);
});

test('database rows round-trip back into snapshots', async () => {
  const snap = await collectSnapshot({ fetchFn: fakeFetch() });
  const rows = snapshotToRows(snap);
  assert.equal(rows.length, 4);
  assert.ok(rows.every((r) => r.run_id === snap.runId && r.universe_id && r.name));
  const [back] = rowsToSnapshots(rows);
  assert.equal(back.games.length, 4);
  assert.equal(back.games.find((x) => x.universeId === 1).visits, 12_000_000);
});

test('local snapshot files save and load', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'snaps-'));
  const snap = await collectSnapshot({ fetchFn: fakeFetch(), now: new Date() });
  saveLocal(snap, dir);
  const loaded = loadLocal({ dir });
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].games.length, 4);
});

test('TikTok probe reports not usable when pages are blocked', async () => {
  const fetchFn = async () => ({ ok: false, status: 403, text: async () => 'blocked' });
  const { anyUsable, results } = await runProbes({ fetchFn });
  assert.equal(anyUsable, false);
  assert.equal(results.length, 2);
});

test('TikTok probe spots usable data', async () => {
  const fetchFn = async () => ({ ok: true, status: 200, text: async () => '{"hashtag_name":"roblox"}' });
  assert.equal((await runProbes({ fetchFn })).anyUsable, true);
});

test('rate limit wait follows the reset time Roblox sends, with a cap and a default', () => {
  const res = (h) => ({ headers: new Headers(h) });
  assert.equal(rateLimitWait(res({ 'x-ratelimit-reset': '42' })), 43_000);
  assert.equal(rateLimitWait(res({ 'retry-after': '5', 'x-ratelimit-reset': '42' })), 6_000);
  assert.equal(rateLimitWait(res({ 'retry-after': '9999' })), config.maxWaitMs);
  assert.equal(rateLimitWait(res({})), config.rateLimitMs);
});

test('loading snapshots pages in a unique order, so no rows are skipped or repeated', async () => {
  const all = Array.from({ length: 1056 }, (_, i) => ({
    id: i + 1, run_id: i < 528 ? 'a' : 'b', captured_at: '2026-12-11T01:00:00Z',
    universe_id: i + 1, root_place_id: null, name: `g${i}`, playing: 1, visits: 1,
  }));
  const orders = [];
  const query = {
    select: () => query, gte: () => query,
    order: (col) => { orders.push(col); return query; },
    range: async (from, to) => ({ data: all.slice(from, to + 1), error: null }),
  };
  const snaps = await loadFromSupabase({ from: () => query }, { now: new Date('2026-12-12T00:00:00Z') });
  assert.deepEqual(snaps.map((s) => s.games.length), [528, 528]);
  assert.deepEqual(orders.slice(0, 2), ['captured_at', 'id']);
});
