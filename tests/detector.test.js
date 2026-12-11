// Checkpoint 5 (offline): feeds the trend detector fake rising and falling data and
// checks it flags the right games.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectTrends, pickBaseline, toMechanicRows, formatReport, DEFAULTS } from '../src/trends/detector.js';
import { tagMechanics, genreOf } from '../src/trends/mechanics.js';

const snap = (capturedAt, games) => ({ runId: capturedAt, capturedAt, games });
const game = (universeId, name, playing, extra = {}) => ({
  universeId, rootPlaceId: universeId * 10, name, playing, visits: playing * 1000, genre: 'Simulation', sorts: [], ...extra,
});

// Three daily scans. Story:
//  1 Deep Sea Fishing Sim: climbing every day   (should be rising, streak 2)
//  2 Mega Tycoon: crashing                       (should be falling)
//  3 Big Steady Game: flat                       (steady)
//  4 Tiny Click Game: 20 -> 80, too small        (ignored, not rising)
//  5 Lake Fishing Frenzy: brand new today        (new)
//  6 River Fisher: small gain under +25%         (steady)
//  7 Old Obby: was on charts, gone today         (dropped off)
//  8 Noon Spike Merge: +40% but only +60 players  (not rising: gain too small)
const day1 = snap('2026-12-09T20:00:00.000Z', [
  game(1, 'Deep Sea Fishing Sim', 500), game(2, 'Mega Tycoon', 8000), game(3, 'Big Steady Game', 100000),
  game(4, 'Tiny Click Game', 20), game(6, 'River Fisher', 1000), game(7, 'Old Obby', 900), game(8, 'Noon Spike Merge', 150),
]);
const day2 = snap('2026-12-10T20:00:00.000Z', [
  game(1, 'Deep Sea Fishing Sim', 900), game(2, 'Mega Tycoon', 6000), game(3, 'Big Steady Game', 101000),
  game(4, 'Tiny Click Game', 40), game(6, 'River Fisher', 1050), game(7, 'Old Obby', 800), game(8, 'Noon Spike Merge', 150),
]);
const day3 = snap('2026-12-11T20:00:00.000Z', [
  game(1, 'Deep Sea Fishing Sim', 2400, { sorts: ['up-and-coming'] }), game(2, 'Mega Tycoon', 3000),
  game(3, 'Big Steady Game', 99000), game(4, 'Tiny Click Game', 80), game(5, 'Lake Fishing Frenzy', 3500),
  game(6, 'River Fisher', 1200), game(8, 'Noon Spike Merge', 210),
]);

const byName = (r, name) => r.games.find((g) => g.name === name);

test('flags the right rising, falling, new and steady games', () => {
  const r = detectTrends([day3, day1, day2]); // order shouldn't matter
  assert.equal(r.comparedWith, day2.capturedAt);
  assert.equal(r.hoursApart, 24);

  assert.equal(byName(r, 'Deep Sea Fishing Sim').status, 'rising');
  assert.equal(byName(r, 'Mega Tycoon').status, 'falling');
  assert.equal(byName(r, 'Big Steady Game').status, 'steady');
  assert.equal(byName(r, 'Tiny Click Game').status, 'steady', 'too small to count');
  assert.equal(byName(r, 'Lake Fishing Frenzy').status, 'new');
  assert.equal(byName(r, 'River Fisher').status, 'steady', '+14% is under the bar');
  assert.equal(byName(r, 'Noon Spike Merge').status, 'steady', 'only +60 players');

  assert.deepEqual(r.rising.map((g) => g.name).sort(), ['Deep Sea Fishing Sim', 'Lake Fishing Frenzy']);
  assert.deepEqual(r.falling.map((g) => g.name), ['Mega Tycoon']);
  assert.deepEqual(r.droppedOff.map((g) => g.name), ['Old Obby']);
});

test('rising games carry real evidence', () => {
  const r = detectTrends([day1, day2, day3]);
  const fish = byName(r, 'Deep Sea Fishing Sim');
  assert.match(fish.evidence[0], /900 → 2,400 \(\+167%\) in 24h/);
  assert.ok(fish.evidence.some((e) => /visits a day/.test(e)));
  assert.ok(fish.evidence.includes('Up 2 scans in a row'));
  assert.ok(fish.evidence.includes("On Roblox's Up-and-Coming chart"));
  for (const g of r.rising) assert.ok(g.evidence.length > 0, `${g.name} has evidence`);
});

test('counts fishing as a spreading mechanic', () => {
  const r = detectTrends([day1, day2, day3]);
  const fishing = r.mechanics.find((m) => m.mechanic === 'fishing');
  assert.equal(fishing.gameCount, 3);
  assert.equal(fishing.change, 1);
  assert.equal(fishing.risingCount, 2);
  assert.equal(r.mechanics[0].mechanic, 'fishing', 'most-rising mechanic comes first');
  assert.ok(r.spreading.some((m) => m.mechanic === 'fishing'));
  const tycoon = r.mechanics.find((m) => m.mechanic === 'tycoon');
  assert.equal(tycoon.risingCount, 0);
  const obby = r.mechanics.find((m) => m.mechanic === 'obby');
  assert.equal(obby.change, -1, 'obby left the charts');
});

test('top games overall include every genre, biggest first', () => {
  const r = detectTrends([day1, day2, day3]);
  assert.equal(r.topOverall[0].name, 'Big Steady Game');
  assert.ok(r.topOverall.length <= DEFAULTS.topN);
});

test('one snapshot: no comparisons, but still lists top games', () => {
  const r = detectTrends([day3]);
  assert.equal(r.enoughHistory, false);
  assert.equal(r.rising.length, 0);
  assert.equal(r.topOverall[0].name, 'Big Steady Game');
  assert.match(formatReport(r), /Only one usable snapshot/);
});

test('snapshots only an hour apart are not compared', () => {
  const soon = snap('2026-12-11T21:00:00.000Z', day3.games);
  assert.equal(pickBaseline([day3, soon]), null);
  assert.equal(pickBaseline([day1, day2, day3]).capturedAt, day2.capturedAt);
});

test('no snapshots gives a helpful error', () => {
  assert.throws(() => detectTrends([]), /npm run collect/);
});

test('mechanic rows match the trending_mechanics table', () => {
  const rows = toMechanicRows(detectTrends([day1, day2, day3]));
  const fishing = rows.find((x) => x.mechanic === 'fishing');
  assert.deepEqual(Object.keys(fishing).sort(), ['as_of', 'change', 'example_games', 'game_count', 'mechanic', 'rising_count']);
  assert.equal(fishing.as_of, '2026-12-11');
});

test('mechanic tagging: matches real words, not pieces of words', () => {
  assert.deepEqual(tagMechanics({ name: 'Fishing Simulator' }), ['fishing', 'simulator']);
  assert.ok(tagMechanics({ name: 'Pet Hatching Clicker' }).includes('pets'));
  assert.ok(tagMechanics({ name: 'Pet Hatching Clicker' }).includes('clicking'));
  assert.ok(!tagMechanics({ name: 'Competition Arena' }).includes('pets'), '"pet" inside "competition"');
  assert.ok(!tagMechanics({ name: 'Selfish Speedrun' }).includes('fishing'), '"fish" inside "selfish"');
  assert.ok(tagMechanics({ name: 'Grow a Veggie Patch' }).includes('gardening'));
  assert.ok(tagMechanics({ name: 'Mega Tower of Doom' }).includes('obby'));
  assert.ok(tagMechanics({ name: 'Plain Name', genre: 'Simulation' }).includes('simulator'));
  assert.deepEqual(tagMechanics({ name: 'Untitled' }), []);
});

test('genre falls back to a guess when Roblox says "All"', () => {
  assert.equal(genreOf({ name: 'Ninja Tycoon', genre: 'All' }), 'Tycoon');
  assert.equal(genreOf({ name: 'Something', genre: 'Shooter' }), 'Shooter');
  assert.equal(genreOf({ name: 'Something', genre: '' }), 'Unknown');
});
