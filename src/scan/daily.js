// Checkpoint 6: the daily scan. One run = collect a Roblox snapshot, detect trends
// against earlier snapshots, then write one short daily note (plus mechanic counts).
// Everything it touches is passed in as `deps`, so tests run it without the internet.
import { detectTrends, toMechanicRows } from '../trends/detector.js';

export const TIME_ZONE = 'America/Los_Angeles';

/** The calendar date in Kayden's time zone (an evening scan shouldn't count as tomorrow). */
export function localDate(when, timeZone = TIME_ZONE) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(when);
}

const fmt = (n) => Math.round(n).toLocaleString('en-US');
const pct = (x) => `${x >= 0 ? '+' : ''}${Math.round(x * 100)}%`;

const slim = (g) => ({
  universeId: g.universeId,
  name: g.name,
  genre: g.genre,
  mechanics: g.mechanics,
  playing: g.playing,
  playingBefore: g.playingBefore,
  change: g.change === null ? null : Math.round(g.change * 1000) / 1000,
  status: g.status,
  evidence: g.evidence,
  url: g.rootPlaceId ? `https://www.roblox.com/games/${g.rootPlaceId}` : null,
});

/** Builds the daily_notes row from a trend result. Short summary, complete data. */
export function buildDailyNote(result, { sources, now = new Date(), timeZone = TIME_ZONE, maxRising = 10 } = {}) {
  const parts = [];
  const top = result.topOverall[0];

  if (!result.enoughHistory) {
    parts.push(`First scan: no earlier snapshot about a day old to compare with yet, so nothing is marked rising.`);
  } else {
    const rising = result.rising;
    if (rising.length) {
      const lead = rising[0];
      const how = lead.status === 'new' ? `new on the charts at ${fmt(lead.playing)} playing` : `${pct(lead.change)} to ${fmt(lead.playing)} playing`;
      parts.push(`${rising.length} game${rising.length === 1 ? '' : 's'} rising, led by ${lead.name} (${how}).`);
    } else {
      parts.push('No games rising past the bar today.');
    }
    if (result.falling.length) parts.push(`${result.falling.length} falling.`);
    const spreading = result.spreading.filter((m) => m.mechanic !== 'simulator').slice(0, 3);
    if (spreading.length) {
      parts.push(`Spreading: ${spreading.map((m) => `${m.mechanic} (${m.risingCount} rising)`).join(', ')}.`);
    }
  }
  if (top) parts.push(`Biggest game overall: ${top.name} (${top.genre}, ${fmt(top.playing)} playing).`);
  if (!sources.tiktok) parts.push('Roblox data only.');

  return {
    note_date: localDate(now, timeZone),
    summary: parts.join(' '),
    top_games: result.topOverall.map(slim),
    rising_games: result.rising.slice(0, maxRising).map(slim),
    mechanics: result.mechanics.map((m) => ({
      mechanic: m.mechanic, gameCount: m.gameCount, change: m.change, risingCount: m.risingCount, examples: m.examples,
    })),
    sources: {
      ...sources,
      snapshot_at: result.asOf,
      compared_with: result.comparedWith,
      hours_apart: result.hoursApart,
      games_scanned: result.games.length,
      falling_count: result.falling.length,
    },
  };
}

/**
 * Runs the whole scan. deps:
 *   collect()            -> snapshot          (Roblox collector)
 *   saveSnapshot(snap)   -> void
 *   loadSnapshots()      -> snapshots[]       (should include the one just saved)
 *   saveNote(note)       -> void              (upsert by note_date)
 *   saveMechanics(rows)  -> void              (upsert by as_of + mechanic)
 *   tiktokUsable()       -> boolean           (optional)
 */
export async function runDailyScan(deps, { now = new Date(), log = () => {} } = {}) {
  log('1/4 Collecting Roblox charts...');
  const snapshot = await deps.collect();
  if (!snapshot.games.length) throw new Error('The collector returned zero games, so no note was written.');
  await deps.saveSnapshot(snapshot);
  log(`    ${snapshot.games.length} games saved.`);

  log('2/4 Detecting trends...');
  let snapshots = await deps.loadSnapshots();
  if (!snapshots.some((s) => s.runId === snapshot.runId)) snapshots = [...snapshots, snapshot];
  const result = detectTrends(snapshots);

  log('3/4 Checking sources...');
  let tiktok = false;
  if (deps.tiktokUsable) {
    try {
      tiktok = Boolean(await deps.tiktokUsable());
    } catch {
      tiktok = false;
    }
  }

  log('4/4 Writing the daily note...');
  const note = buildDailyNote(result, { sources: { roblox: true, tiktok }, now });
  await deps.saveMechanics(toMechanicRows(result));
  await deps.saveNote(note);
  return { note, result, snapshot };
}

/** A short terminal view of a note. */
export function formatNote(note) {
  const lines = [`Daily note for ${note.note_date}`, '', note.summary, '', 'Top games overall:'];
  note.top_games.forEach((g, i) => lines.push(`  ${i + 1}. ${g.name} (${g.genre}): ${fmt(g.playing)} playing`));
  if (note.rising_games.length) {
    lines.push('', 'Rising:');
    for (const g of note.rising_games) lines.push(`  ↑ ${g.name}: ${g.evidence.join('; ')}`);
  }
  return lines.join('\n');
}
