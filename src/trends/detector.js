// Checkpoint 5: trend detector.
// Compares snapshots over time to find rising and falling games, tags each game's
// genre and mechanics, and counts which mechanics are spreading.
//
// Player counts swing a lot through the day, so the main comparison is against the
// snapshot closest to 24 hours earlier (same time of day). Run the scan at the same
// time each day for the cleanest numbers.
import { tagMechanics, genreOf } from './mechanics.js';

export const DEFAULTS = {
  baselineHours: 24, // compare against the snapshot nearest this long ago
  minGapHours: 12, // never compare two snapshots closer together than this
  minPlayers: 300, // ignore games smaller than this (too noisy)
  risePct: 0.25, // +25% or more = rising
  fallPct: -0.25, // -25% or more = falling
  minGain: 100, // and at least this many extra players
  topN: 10,
};

const fmt = (n) => (n === null || n === undefined ? '?' : Math.round(n).toLocaleString('en-US'));
const pct = (x) => `${x >= 0 ? '+' : ''}${Math.round(x * 100)}%`;

/** Picks the earlier snapshot to compare the latest one against. */
export function pickBaseline(snapshots, opts = DEFAULTS) {
  const latest = snapshots.at(-1);
  const t = new Date(latest.capturedAt).getTime();
  const target = t - opts.baselineHours * 36e5;
  const candidates = snapshots
    .slice(0, -1)
    .filter((s) => t - new Date(s.capturedAt).getTime() >= opts.minGapHours * 36e5);
  if (!candidates.length) return null;
  return candidates.reduce((best, s) =>
    Math.abs(new Date(s.capturedAt).getTime() - target) < Math.abs(new Date(best.capturedAt).getTime() - target) ? s : best
  );
}

/** How many snapshots in a row (ending now) this game's players went up. */
function riseStreak(universeId, snapshots) {
  let streak = 0;
  for (let i = snapshots.length - 1; i > 0; i--) {
    const now = snapshots[i].games.find((g) => g.universeId === universeId);
    const before = snapshots[i - 1].games.find((g) => g.universeId === universeId);
    if (!now || !before || now.playing <= before.playing) break;
    streak++;
  }
  return streak;
}

export function detectTrends(snapshots, options = {}) {
  const opts = { ...DEFAULTS, ...options };
  if (!snapshots.length) throw new Error('No snapshots to compare. Run `npm run collect` first.');
  const sorted = [...snapshots].sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
  const latest = sorted.at(-1);
  const baseline = pickBaseline(sorted, opts);
  const hours = baseline ? (new Date(latest.capturedAt) - new Date(baseline.capturedAt)) / 36e5 : null;
  const before = new Map((baseline?.games ?? []).map((g) => [g.universeId, g]));

  const games = latest.games.map((g) => {
    const prev = before.get(g.universeId);
    const mechanics = tagMechanics(g);
    const out = {
      universeId: g.universeId,
      rootPlaceId: g.rootPlaceId ?? null,
      name: g.name,
      genre: genreOf(g),
      mechanics,
      playing: g.playing,
      visits: g.visits ?? null,
      sorts: g.sorts ?? [],
      playingBefore: prev?.playing ?? null,
      change: null,
      visitsPerDay: null,
      status: 'steady',
      evidence: [],
    };
    if (!baseline) return out;

    if (!prev) {
      if (g.playing >= opts.minPlayers) {
        out.status = 'new';
        out.evidence.push(`New on the charts with ${fmt(g.playing)} playing`);
      }
    } else {
      out.change = prev.playing > 0 ? (g.playing - prev.playing) / prev.playing : null;
      const gain = g.playing - prev.playing;
      if (prev.visits !== null && prev.visits !== undefined && g.visits !== null && g.visits !== undefined && hours > 0) {
        const perDay = ((g.visits - prev.visits) / hours) * 24;
        out.visitsPerDay = perDay >= 0 ? perDay : null; // visits only go up; ignore bad data
      }
      const bigEnough = Math.max(g.playing, prev.playing) >= opts.minPlayers;
      if (bigEnough && out.change !== null && out.change >= opts.risePct && gain >= opts.minGain) {
        out.status = 'rising';
      } else if (bigEnough && prev.playing >= opts.minPlayers && out.change !== null && out.change <= opts.fallPct) {
        out.status = 'falling';
      }
      if (out.status !== 'steady') {
        out.evidence.push(`Players ${fmt(prev.playing)} → ${fmt(g.playing)} (${pct(out.change)}) in ${Math.round(hours)}h`);
        if (out.visitsPerDay !== null) out.evidence.push(`About ${fmt(out.visitsPerDay)} visits a day`);
      }
    }
    if (out.status === 'rising' || out.status === 'new') {
      const streak = riseStreak(g.universeId, sorted);
      if (streak >= 2) out.evidence.push(`Up ${streak} scans in a row`);
      if (out.sorts.includes('up-and-coming')) out.evidence.push("On Roblox's Up-and-Coming chart");
      if (out.sorts.includes('top-trending')) out.evidence.push("On Roblox's Trending chart");
    }
    return out;
  });

  const byPlayers = (a, b) => b.playing - a.playing;
  const rising = games
    .filter((g) => g.status === 'rising' || g.status === 'new')
    .sort((a, b) => (b.change ?? 1) * Math.log10(b.playing + 10) - (a.change ?? 1) * Math.log10(a.playing + 10));
  const falling = games.filter((g) => g.status === 'falling').sort((a, b) => a.change - b.change);
  const latestIds = new Set(latest.games.map((g) => g.universeId));
  const droppedOff = (baseline?.games ?? [])
    .filter((g) => !latestIds.has(g.universeId) && g.playing >= opts.minPlayers)
    .map((g) => ({ universeId: g.universeId, name: g.name, playingBefore: g.playing }));

  // Mechanic spread: how many charted games use it now vs before, and how many are rising.
  const countTags = (list) => {
    const m = new Map();
    for (const g of list) for (const t of tagMechanics(g)) m.set(t, (m.get(t) ?? 0) + 1);
    return m;
  };
  const nowCounts = countTags(latest.games);
  const beforeCounts = countTags(baseline?.games ?? []);
  const allTags = new Set([...nowCounts.keys(), ...beforeCounts.keys()]);
  const mechanics = [...allTags]
    .map((mechanic) => {
      const tagged = games.filter((g) => g.mechanics.includes(mechanic));
      return {
        mechanic,
        gameCount: nowCounts.get(mechanic) ?? 0,
        change: baseline ? (nowCounts.get(mechanic) ?? 0) - (beforeCounts.get(mechanic) ?? 0) : 0,
        risingCount: tagged.filter((g) => g.status === 'rising' || g.status === 'new').length,
        examples: tagged.sort(byPlayers).slice(0, 3).map((g) => g.name),
      };
    })
    .sort((a, b) => b.risingCount - a.risingCount || b.change - a.change || b.gameCount - a.gameCount);

  return {
    asOf: latest.capturedAt,
    comparedWith: baseline?.capturedAt ?? null,
    hoursApart: hours === null ? null : Math.round(hours),
    enoughHistory: Boolean(baseline),
    topOverall: [...games].sort(byPlayers).slice(0, opts.topN),
    rising,
    falling,
    droppedOff,
    mechanics,
    spreading: mechanics.filter((m) => m.risingCount > 0 || m.change > 0),
    games,
  };
}

/** Rows for the trending_mechanics table. */
export function toMechanicRows(result) {
  const asOf = result.asOf.slice(0, 10);
  return result.mechanics.map((m) => ({
    as_of: asOf,
    mechanic: m.mechanic,
    game_count: m.gameCount,
    rising_count: m.risingCount,
    change: m.change,
    example_games: m.examples,
  }));
}

/** A short plain-text report for the terminal. */
export function formatReport(r) {
  const lines = [];
  lines.push(`Trends as of ${r.asOf}`);
  if (!r.enoughHistory) {
    lines.push('Only one usable snapshot so far: run the collector again in about 24 hours to see what is rising.');
  } else {
    lines.push(`Compared with ${r.comparedWith} (${r.hoursApart}h earlier)`);
  }
  lines.push('', 'Top games overall:');
  r.topOverall.forEach((g, i) => lines.push(`  ${i + 1}. ${g.name} (${g.genre}): ${fmt(g.playing)} playing`));
  if (r.enoughHistory) {
    lines.push('', `Rising (${r.rising.length}):`);
    for (const g of r.rising.slice(0, 15)) lines.push(`  ↑ ${g.name} [${g.mechanics.join(', ') || 'untagged'}]: ${g.evidence.join('; ')}`);
    lines.push('', `Falling (${r.falling.length}):`);
    for (const g of r.falling.slice(0, 10)) lines.push(`  ↓ ${g.name}: ${g.evidence.join('; ')}`);
  }
  lines.push('', 'Mechanics (games on the charts, change, rising):');
  for (const m of r.mechanics.slice(0, 12)) {
    const ch = m.change > 0 ? `+${m.change}` : `${m.change}`;
    lines.push(`  ${m.mechanic}: ${m.gameCount} game${m.gameCount === 1 ? '' : 's'} (${ch}), ${m.risingCount} rising. e.g. ${m.examples.join(', ')}`);
  }
  return lines.join('\n');
}
