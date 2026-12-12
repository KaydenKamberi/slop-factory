// Checkpoint 8 (offline): the weekly brief writer with a fake writer in place of
// Claude Code. Checks every brief has all fields and real evidence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, chmodSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { buildWeeklyContext, buildWeeklyReport, weekOf } from '../src/briefs/context.js';
import { validateBriefs, extractJson } from '../src/briefs/validate.js';
import { runWeeklyBriefs, claudeCodeWriter } from '../src/briefs/weekly.js';
import { briefPrompt } from '../src/briefs/prompt.js';

const g = (universeId, name, playing, extra = {}) => ({
  universeId, name, genre: 'Simulation', mechanics: [], playing, url: `https://www.roblox.com/games/${universeId * 10}`, ...extra,
});
const note = (date, rising) => ({
  note_date: date,
  summary: 'x',
  top_games: [g(900, 'Giant Hangout World', 150000, { genre: 'Roleplay' }), g(901, 'Big Battle Arena', 80000, { genre: 'Fighting' })],
  rising_games: rising,
  mechanics: [
    { mechanic: 'fishing', gameCount: 4, change: 1, risingCount: 2, examples: ['Reef Rod Rush'] },
    { mechanic: 'pets', gameCount: 6, change: 0, risingCount: 1, examples: ['Critter Hatch'] },
  ],
  sources: { roblox: true, tiktok: false },
});
const riser = (id, name, playing, change, mech) =>
  g(id, name, playing, { change, mechanics: [mech], status: 'rising', evidence: [`Players up ${Math.round(change * 100)}%`] });
const NOTES = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'].map((d, i) =>
  note(d, [riser(1, 'Reef Rod Rush', 2000 + i * 500, 0.4, 'fishing'), riser(2, 'Critter Hatch', 1200, 0.3, 'pets')])
);
const NOW = new Date('2026-12-11T20:00:00Z');
const ctx = () => buildWeeklyContext(NOTES, { now: NOW, builtCount: 0 });

const goodBrief = (title, extra = {}) => ({
  title,
  theme: 'Glowing deep-sea creatures in an abandoned underwater lab',
  core_loop: 'Cast, reel in glowing fish, sell them, buy a stronger rod',
  twist: 'Fish mutate into rarer colours the longer they sit in your tank',
  templates: ['click-to-gain', 'basic-shop', 'rebirths'],
  complexity: 'Low',
  evidence: [
    { universeId: 1, claim: 'Reef Rod Rush rose on 5 of 5 days, up 40% at its best' },
    { mechanic: 'fishing', claim: 'Fishing had 10 rising-game days this week' },
  ],
  ui_theme: { shop_title: 'ABYSS SHOP', mascot: 'a lantern fish in a diving helmet', decoration: 'coral and bubbles', accent: 'cyan' },
  ...extra,
});
const GOOD = { briefs: [goodBrief('Glowfish Lab'), goodBrief('Tank Tycoon Tides'), goodBrief('Abyss Angler')] };

test('weekly context gathers the week correctly', () => {
  const c = ctx();
  assert.equal(c.week_of, '2026-12-07', 'Monday of the week');
  assert.equal(c.days_used, 5);
  const reef = c.rising_games.find((x) => x.universeId === 1);
  assert.equal(reef.daysRising, 5);
  assert.equal(reef.latestPlaying, 4000);
  assert.equal(c.big_games[0].name, 'Giant Hangout World', 'big games are any genre, biggest first');
  assert.equal(c.mechanics[0].mechanic, 'fishing');
  assert.equal(c.mechanics[0].risingGameDays, 10);
  assert.equal(c.rules.low_only, true);
});

test('weekOf uses Monday in San Diego time', () => {
  assert.equal(weekOf(new Date('2026-12-14T07:00:00Z')), '2026-12-07', 'Sunday 11pm local is still last week');
  assert.equal(weekOf(new Date('2026-12-14T09:00:00Z')), '2026-12-14');
});

test('a good draft passes and is normalised for the briefs table', () => {
  const r = validateBriefs(GOOD, ctx());
  assert.deepEqual(r.errors, []);
  assert.equal(r.briefs.length, 3);
  const b = r.briefs[0];
  assert.equal(b.status, 'pending');
  assert.equal(b.week_of, '2026-12-07');
  assert.equal(b.evidence[0].game, 'Reef Rod Rush');
  assert.match(b.evidence[0].url, /roblox\.com\/games/);
  assert.deepEqual(b.ui_theme, { shop_title: 'ABYSS SHOP', mascot: 'a lantern fish in a diving helmet', decoration: 'coral and bubbles', accent: 'cyan' });
});

test('every brief needs a house-style ui_theme', () => {
  const e = errorsFor([
    goodBrief('A one', { ui_theme: undefined }),
    goodBrief('A two', { ui_theme: { shop_title: 'SHOP', mascot: 'a crab', decoration: 'shells', accent: 'pink' } }),
    goodBrief('A three', { ui_theme: { shop_title: 'SHOP', mascot: '', decoration: 'shells', accent: 'red' } }),
  ]);
  assert.match(e, /A one"\): missing ui_theme/);
  assert.match(e, /ui_theme.accent must be one of/);
  assert.match(e, /ui_theme is missing mascot/);
});

const errorsFor = (briefs, c = ctx()) => validateBriefs({ briefs }, c).errors.join('\n');

test('flags missing fields and the wrong number of briefs', () => {
  const e = errorsFor([goodBrief('A one', { twist: '' }), goodBrief('A two', { templates: [] })]);
  assert.match(e, /Write 3 to 5 briefs \(got 2\)/);
  assert.match(e, /missing twist/);
  assert.match(e, /missing templates/);
  assert.match(validateBriefs({ nope: 1 }, ctx()).errors[0], /briefs/);
});

test('flags fake or weak evidence', () => {
  const e = errorsFor([
    goodBrief('One A', { evidence: [{ universeId: 777, claim: 'Up 50%' }, { mechanic: 'fishing', claim: '10 days' }] }),
    goodBrief('Two B', { evidence: [{ mechanic: 'fishing', claim: 'This is popular' }, { mechanic: 'cooking', claim: '3 games' }] }),
    goodBrief('Three C', { evidence: [{ universeId: 1, claim: 'up 40%' }] }),
  ]);
  assert.match(e, /game 777 is not in this week's notes/);
  assert.match(e, /needs a real number/);
  assert.match(e, /mechanic "cooking" is not in this week's notes/);
  assert.match(e, /at least one evidence item must point at a real game/);
  assert.match(e, /needs at least 2 evidence items/);
});

test('flags made-up numbers about a real game', () => {
  const e = errorsFor([
    goodBrief('Z1 game', { evidence: [{ universeId: 1, claim: 'Reef Rod Rush hit 99,999 players' }, { mechanic: 'fishing', claim: '10 days' }] }),
    goodBrief('Z2 game', { evidence: [{ universeId: 1, claim: 'Reef Rod Rush at 4,000 playing' }, { mechanic: 'fishing', claim: '10 days' }] }),
    goodBrief('Z3 game'),
  ]);
  assert.match(e, /Brief 1 .*don't match the data for Reef Rod Rush/);
  assert.doesNotMatch(e, /Brief 2/, 'real figure with a comma is accepted');
});

test('flags Medium/High while the first games must be Low, and unknown templates', () => {
  const e = errorsFor([goodBrief('X1 game', { complexity: 'Medium' }), goodBrief('X2 game', { templates: ['pets'] }), goodBrief('X3 game', { complexity: 'Huge' })]);
  assert.match(e, /must be Low complexity \(got Medium\)/);
  assert.match(e, /"pets" is not a depot template/);
  assert.match(e, /complexity must be Low, Medium or High/);
  const later = buildWeeklyContext(NOTES, { now: NOW, builtCount: 5 });
  assert.doesNotMatch(errorsFor([goodBrief('Y1 game', { complexity: 'Medium' }), goodBrief('Y2 game'), goodBrief('Y3 game')], later), /must be Low/);
});

test('flags copied game names, duplicate titles and multi-line loops', () => {
  const e = errorsFor([
    goodBrief('Reef Rod Rush 2'),
    goodBrief('Same Title'),
    goodBrief('Same title', { core_loop: 'Line one\nLine two' }),
  ]);
  assert.match(e, /reuses the name of a real game/);
  assert.match(e, /duplicate title/);
  assert.match(e, /core_loop must be one line/);
});

test('extractJson copes with code fences and chatter', () => {
  assert.deepEqual(extractJson('Here you go:\n```json\n{"briefs":[]}\n```'), { briefs: [] });
  assert.deepEqual(extractJson('{"briefs":[1]} thanks'), { briefs: [1] });
  assert.throws(() => extractJson('no json here'), /No JSON/);
});

function memoryDeps(replies) {
  const saved = { briefs: [], reports: [], prompts: [] };
  return {
    saved,
    deps: {
      loadNotes: async () => NOTES,
      countBuilt: async () => 0,
      write: async (p) => { saved.prompts.push(p); return replies.shift(); },
      saveBriefs: async (week, rows) => saved.briefs.push(...rows),
      saveReport: async (r) => saved.reports.push(r),
    },
  };
}

test('full run: bad draft gets sent back with its errors, good draft is saved', async () => {
  const bad = JSON.stringify({ briefs: [goodBrief('Only one')] });
  const { deps, saved } = memoryDeps(['not json at all', bad, JSON.stringify(GOOD)]);
  const r = await runWeeklyBriefs(deps, { now: NOW, attempts: 3 });
  assert.equal(r.attempts, 3);
  assert.equal(saved.briefs.length, 3);
  assert.equal(saved.reports.length, 1);
  assert.match(saved.prompts[1], /was not valid JSON/);
  assert.match(saved.prompts[2], /Write 3 to 5 briefs \(got 1\)/);
  assert.match(saved.reports[0].summary, /Week of 2026-12-07, from 5 daily scans/);
});

test('full run: gives up cleanly and saves nothing if checks keep failing', async () => {
  const { deps, saved } = memoryDeps(['{}', '{}']);
  await assert.rejects(runWeeklyBriefs(deps, { now: NOW }), /still failed the checks/);
  assert.equal(saved.briefs.length, 0);
  assert.equal(saved.reports.length, 0);
});

test('needs at least 3 days of notes', async () => {
  const { deps } = memoryDeps([]);
  deps.loadNotes = async () => NOTES.slice(0, 2);
  await assert.rejects(runWeeklyBriefs(deps), /need at least 3/);
});

test('prompt carries the rules and the data', () => {
  const p = briefPrompt(ctx());
  assert.match(p, /EVERY brief must be Low/);
  assert.match(p, /Reef Rod Rush/);
  assert.match(p, /Original creatures, characters and names only/);
  assert.match(p, /ui_theme/);
  assert.match(p, /roblox-ui-style/);
});

test('Claude Code writer: reads JSON output and strips ANTHROPIC_API_KEY', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fakeclaude-'));
  // Windows can't run a shebang script, so there the fake is a .cmd that calls node.
  const script = join(dir, 'claude.js');
  const bin = process.platform === 'win32' ? join(dir, 'claude.cmd') : script;
  writeFileSync(script, `#!/usr/bin/env node
let input = '';
process.stdin.on('data', (d) => (input += d));
process.stdin.on('end', () => {
  const args = process.argv.slice(2).join(' ');
  const result = JSON.stringify({ args, hasKey: Boolean(process.env.ANTHROPIC_API_KEY), promptLength: input.length });
  console.log(JSON.stringify({ type: 'result', is_error: false, result }));
});
`);
  chmodSync(script, 0o755);
  if (process.platform === 'win32') writeFileSync(bin, '@node "%~dp0claude.js" %*\r\n');
  process.env.ANTHROPIC_API_KEY = 'should-not-leak';
  try {
    const out = JSON.parse(await claudeCodeWriter({ bin })('hello prompt'));
    assert.equal(out.hasKey, false, 'API key never reaches Claude Code');
    assert.equal(out.args, '-p --output-format json');
    assert.equal(out.promptLength, 'hello prompt'.length);
  } finally {
    delete process.env.ANTHROPIC_API_KEY;
  }
});

test('Claude Code writer: clear error when it is not installed', async () => {
  await assert.rejects(claudeCodeWriter({ bin: '/nope/claude' })('x'), /Could not start Claude Code|exited with code/);
});

test('briefs and the weekly report fit the real tables', async () => {
  const db = new PGlite();
  await db.exec(readFileSync(new URL('../supabase/migrations/0001_idea_factory.sql', import.meta.url), 'utf8'));
  const { briefs } = validateBriefs(GOOD, ctx());
  for (const b of briefs) {
    await db.query(
      `insert into briefs (week_of, title, theme, core_loop, twist, templates, complexity, evidence, ui_theme, status)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [b.week_of, b.title, b.theme, b.core_loop, b.twist, b.templates, b.complexity, JSON.stringify(b.evidence), JSON.stringify(b.ui_theme), b.status]
    );
  }
  const r = buildWeeklyReport(ctx());
  await db.query(
    `insert into weekly_reports (week_of, summary, big_games, mechanics, days_used) values ($1,$2,$3,$4,$5)`,
    [r.week_of, r.summary, JSON.stringify(r.big_games), JSON.stringify(r.mechanics), r.days_used]
  );
  assert.equal((await db.query(`select count(*)::int as n from briefs where status = 'pending'`)).rows[0].n, 3);
  assert.equal((await db.query(`select ui_theme from briefs limit 1`)).rows[0].ui_theme.accent, 'cyan');
  assert.equal((await db.query(`select big_games from weekly_reports`)).rows[0].big_games[0].name, 'Giant Hangout World');
});
