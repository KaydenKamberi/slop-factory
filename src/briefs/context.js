// Checkpoint 8: turns a week of daily notes into one compact "context" the brief
// writer reads. Everything a brief may cite as evidence comes from here.
import { DEPOT_TEMPLATES, ALWAYS_INCLUDED } from './depot.js';
import { localDate } from '../scan/daily.js';

/** Monday of the week containing `when`, in Kayden's time zone (YYYY-MM-DD). */
export function weekOf(when = new Date()) {
  const [y, m, d] = localDate(when).split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const dow = (date.getUTCDay() + 6) % 7; // Monday = 0
  date.setUTCDate(date.getUTCDate() - dow);
  return date.toISOString().slice(0, 10);
}

/**
 * notes: daily_notes rows (any order), usually the last 7 days.
 * builtCount: how many games have been built so far (first few must be Low complexity).
 */
export function buildWeeklyContext(notes, { now = new Date(), builtCount = 0, lowOnlyUntil = 3 } = {}) {
  const sorted = [...notes].sort((a, b) => a.note_date.localeCompare(b.note_date));
  const games = new Map();
  const touch = (g) => {
    if (!games.has(g.universeId)) {
      games.set(g.universeId, {
        universeId: g.universeId, name: g.name, genre: g.genre, mechanics: g.mechanics ?? [], url: g.url ?? null,
        daysOnTop: 0, daysRising: 0, playingSeen: [], bestChange: null, latestPlaying: null, evidence: [],
      });
    }
    const e = games.get(g.universeId);
    e.name = g.name;
    e.latestPlaying = g.playing;
    e.playingSeen.push(g.playing);
    return e;
  };

  for (const note of sorted) {
    for (const g of note.top_games ?? []) touch(g).daysOnTop++;
    for (const g of note.rising_games ?? []) {
      const e = touch(g);
      e.daysRising++;
      if (g.change !== null && g.change !== undefined) e.bestChange = Math.max(e.bestChange ?? -Infinity, g.change);
      for (const line of g.evidence ?? []) e.evidence.push(`${note.note_date}: ${line}`);
    }
  }

  const mechanics = new Map();
  for (const note of sorted) {
    for (const m of note.mechanics ?? []) {
      const e = mechanics.get(m.mechanic) ?? { mechanic: m.mechanic, risingGameDays: 0, latestGameCount: 0, netChange: 0, examples: [] };
      e.risingGameDays += m.risingCount ?? 0;
      e.latestGameCount = m.gameCount ?? 0;
      e.netChange += m.change ?? 0;
      e.examples = m.examples ?? e.examples;
      mechanics.set(m.mechanic, e);
    }
  }

  const avg = (xs) => xs.reduce((a, b) => a + b, 0) / Math.max(xs.length, 1);
  const all = [...games.values()].map(({ playingSeen, ...g }) => ({ ...g, avgPlaying: Math.round(avg(playingSeen)) }));
  const rising = all.filter((g) => g.daysRising > 0)
    .sort((a, b) => b.daysRising - a.daysRising || (b.bestChange ?? 0) - (a.bestChange ?? 0));
  const bigGames = all.filter((g) => g.daysOnTop > 0)
    .sort((a, b) => b.avgPlaying - a.avgPlaying).slice(0, 10)
    .map(({ evidence, ...g }) => g);

  return {
    week_of: weekOf(now),
    days_used: sorted.length,
    note_dates: sorted.map((n) => n.note_date),
    rising_games: rising.slice(0, 25),
    big_games: bigGames,
    mechanics: [...mechanics.values()].sort((a, b) => b.risingGameDays - a.risingGameDays || b.netChange - a.netChange),
    templates: DEPOT_TEMPLATES,
    always_included: ALWAYS_INCLUDED,
    rules: {
      min_briefs: 3,
      max_briefs: 5,
      low_only: builtCount < lowOnlyUntil,
      games_built_so_far: builtCount,
    },
  };
}

/** Rows for weekly_reports: the "big games worth a look" section. */
export function buildWeeklyReport(context) {
  const top = context.mechanics.filter((m) => m.risingGameDays > 0 && m.mechanic !== 'simulator').slice(0, 3);
  const leader = context.big_games[0];
  const parts = [`Week of ${context.week_of}, from ${context.days_used} daily scan${context.days_used === 1 ? '' : 's'}.`];
  if (top.length) parts.push(`Mechanics with the most rising games: ${top.map((m) => m.mechanic).join(', ')}.`);
  if (leader) parts.push(`Biggest game this week: ${leader.name} (about ${leader.avgPlaying.toLocaleString('en-US')} playing on average).`);
  return {
    week_of: context.week_of,
    summary: parts.join(' '),
    big_games: context.big_games,
    mechanics: context.mechanics.slice(0, 12),
    days_used: context.days_used,
  };
}
