// Checkpoint 4: Roblox data collector.
// Uses Roblox's public, no-login endpoints:
//   - Explore API (the charts on the Roblox home/Charts page): which games are top and rising
//   - Games API: exact player counts, total visits, genre and dates for those games
// Every function takes a `fetchFn` so tests can feed in saved responses instead of the internet.
import { randomUUID } from 'node:crypto';

export const EXPLORE = 'https://apis.roblox.com/explore-api/v1';
export const GAMES = 'https://games.roblox.com/v1/games';

// The charts we care about, in priority order. Roblox renames these now and then;
// any chart not found is skipped and reported, and unknown game charts are kept too.
export const WANTED_SORTS = [
  'top-trending',
  'up-and-coming',
  'top-playing-now',
  'top-earning',
  'top-revisited',
  'top-rated',
];

/** Tunable so tests don't have to wait on retry back-off. */
export const config = { delayMs: 400, rateLimitMs: 20_000, maxWaitMs: 65_000 };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * How long to wait after a 429. Roblox limits requests per 60-second window and says
 * when the window resets, so wait for that; otherwise use a default that outlasts it
 * over the retries.
 */
export function rateLimitWait(res) {
  for (const name of ['retry-after', 'x-ratelimit-reset']) {
    const seconds = Number.parseFloat(res.headers?.get?.(name) ?? '');
    if (seconds >= 0) return Math.min(seconds * 1000 + 1000, config.maxWaitMs);
  }
  return config.rateLimitMs;
}

/** GET JSON with a polite delay and retries on rate limits / server hiccups. */
export async function getJson(url, { fetchFn = fetch, retries = 3, delayMs = config.delayMs } = {}) {
  let lastErr;
  let wait = 0;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt) await sleep(wait || delayMs * 2 ** attempt);
    wait = 0;
    try {
      const res = await fetchFn(url, { headers: { accept: 'application/json' } });
      if (res.status === 429 || res.status >= 500) {
        lastErr = new Error(`HTTP ${res.status} from ${url}`);
        if (res.status === 429) wait = rateLimitWait(res);
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
      return await res.json();
    } catch (err) {
      lastErr = err;
      if (/HTTP 4\d\d/.test(err.message) && !/429/.test(err.message)) break; // don't retry 404 etc.
    }
  }
  throw lastErr;
}

const num = (...vals) => {
  for (const v of vals) {
    if (v === null || v === undefined || v === '') continue;
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
};

/** Normalises one game from an Explore chart (field names vary a little). */
export function normaliseExploreGame(g) {
  const universeId = num(g.universeId, g.universe_id, g.id);
  if (!universeId) return null;
  return {
    universeId,
    rootPlaceId: num(g.rootPlaceId, g.placeId, g.root_place_id),
    name: g.name ?? g.title ?? '(unnamed)',
    description: g.description ?? null,
    playing: num(g.playerCount, g.playing, g.player_count) ?? 0,
    upVotes: num(g.totalUpVotes, g.upVotes),
    downVotes: num(g.totalDownVotes, g.downVotes),
    creatorName: g.creatorName ?? null,
  };
}

/** Lists the charts Roblox currently shows. Returns [{sortId, name, games}]. */
export async function fetchSorts({ fetchFn, sessionId = randomUUID() } = {}) {
  const sorts = [];
  let token = '';
  for (let page = 0; page < 5; page++) {
    const url = `${EXPLORE}/get-sorts?sessionId=${sessionId}&device=computer&country=all` +
      (token ? `&sortsPageToken=${encodeURIComponent(token)}` : '');
    const body = await getJson(url, { fetchFn });
    for (const s of body.sorts ?? []) {
      if (s.contentType && s.contentType !== 'Games') continue;
      if (!Array.isArray(s.games)) continue;
      sorts.push({
        sortId: s.sortId,
        name: s.sortDisplayName ?? s.sortId,
        games: s.games.map(normaliseExploreGame).filter(Boolean),
      });
    }
    token = body.nextSortsPageToken;
    if (!token) break;
  }
  return sorts;
}

/** Gets the full list (up to ~100 games) for one chart. */
export async function fetchSortContent(sortId, { fetchFn, sessionId = randomUUID(), maxPages = 3 } = {}) {
  const games = [];
  let token = '';
  for (let page = 0; page < maxPages; page++) {
    const url = `${EXPLORE}/get-sort-content?sessionId=${sessionId}&sortId=${encodeURIComponent(sortId)}` +
      `&device=computer&country=all` + (token ? `&pageToken=${encodeURIComponent(token)}` : '');
    const body = await getJson(url, { fetchFn });
    games.push(...(body.games ?? []).map(normaliseExploreGame).filter(Boolean));
    token = body.nextPageToken;
    if (!token) break;
  }
  return games;
}

/** Adds exact player counts, visits, genre and dates from the Games API (50 per call). */
export async function fetchGameDetails(universeIds, { fetchFn } = {}) {
  const details = new Map();
  for (let i = 0; i < universeIds.length; i += 50) {
    const batch = universeIds.slice(i, i + 50);
    const body = await getJson(`${GAMES}?universeIds=${batch.join(',')}`, { fetchFn });
    for (const d of body.data ?? []) {
      details.set(Number(d.id), {
        rootPlaceId: num(d.rootPlaceId),
        name: d.name,
        description: d.description ?? null,
        creatorName: d.creator?.name ?? null,
        genre: d.genre_l1 || d.genre || null,
        playing: num(d.playing),
        visits: num(d.visits),
        favorites: num(d.favoritedCount),
        created: d.created ?? null,
        updated: d.updated ?? null,
      });
    }
  }
  return details;
}

/**
 * Runs one full collection. Returns a snapshot:
 * { runId, capturedAt, sources, missingSorts, games: [...] }
 */
export async function collectSnapshot({ fetchFn = fetch, now = new Date(), log = () => {} } = {}) {
  const sessionId = randomUUID();
  const listed = await fetchSorts({ fetchFn, sessionId });
  const byId = new Map(listed.map((s) => [s.sortId, s]));

  const chosen = WANTED_SORTS.filter((id) => byId.has(id));
  const missingSorts = WANTED_SORTS.filter((id) => !byId.has(id));
  // If Roblox renamed everything, fall back to whatever game charts exist.
  if (!chosen.length) chosen.push(...listed.map((s) => s.sortId).slice(0, 6));
  log(`Charts found: ${listed.map((s) => s.sortId).join(', ') || 'none'}`);

  const merged = new Map(); // universeId -> game
  for (const sortId of chosen) {
    let games;
    try {
      games = await fetchSortContent(sortId, { fetchFn, sessionId });
    } catch (err) {
      log(`Full list for ${sortId} failed (${err.message}); using the preview instead.`);
      games = [];
    }
    if (!games.length) games = byId.get(sortId)?.games ?? [];
    games.forEach((g, i) => {
      const rank = i + 1;
      const existing = merged.get(g.universeId);
      if (existing) {
        existing.sorts.push(sortId);
        existing.bestRank = Math.min(existing.bestRank, rank);
      } else {
        merged.set(g.universeId, { ...g, sorts: [sortId], bestRank: rank });
      }
    });
  }

  const details = await fetchGameDetails([...merged.keys()], { fetchFn });
  const games = [...merged.values()].map((g) => {
    const d = details.get(g.universeId) ?? {};
    return {
      universeId: g.universeId,
      rootPlaceId: d.rootPlaceId ?? g.rootPlaceId ?? null,
      name: d.name ?? g.name,
      description: d.description ?? g.description ?? null,
      creatorName: d.creatorName ?? g.creatorName ?? null,
      genre: d.genre ?? null,
      playing: d.playing ?? g.playing ?? 0,
      visits: d.visits ?? null,
      favorites: d.favorites ?? null,
      upVotes: g.upVotes ?? null,
      downVotes: g.downVotes ?? null,
      gameCreated: d.created ?? null,
      gameUpdated: d.updated ?? null,
      sorts: g.sorts,
      bestRank: g.bestRank,
    };
  });
  games.sort((a, b) => b.playing - a.playing);

  return {
    runId: randomUUID(),
    capturedAt: now.toISOString(),
    sources: { roblox: true, tiktok: false },
    chartsUsed: chosen,
    missingSorts,
    games,
  };
}

/** Converts a snapshot into rows for the game_snapshots table. */
export function snapshotToRows(snapshot) {
  return snapshot.games.map((g) => ({
    run_id: snapshot.runId,
    captured_at: snapshot.capturedAt,
    universe_id: g.universeId,
    root_place_id: g.rootPlaceId,
    name: g.name,
    description: g.description ? g.description.slice(0, 2000) : null,
    creator_name: g.creatorName,
    genre: g.genre,
    playing: g.playing,
    visits: g.visits,
    favorites: g.favorites,
    up_votes: g.upVotes,
    down_votes: g.downVotes,
    game_created: g.gameCreated,
    game_updated: g.gameUpdated,
    sorts: g.sorts,
    best_rank: g.bestRank,
  }));
}

/** Turns game_snapshots rows back into snapshots (one per run), oldest first. */
export function rowsToSnapshots(rows) {
  const runs = new Map();
  for (const r of rows) {
    if (!runs.has(r.run_id)) {
      runs.set(r.run_id, { runId: r.run_id, capturedAt: new Date(r.captured_at).toISOString(), games: [] });
    }
    runs.get(r.run_id).games.push({
      universeId: Number(r.universe_id),
      rootPlaceId: r.root_place_id === null ? null : Number(r.root_place_id),
      name: r.name,
      description: r.description,
      creatorName: r.creator_name,
      genre: r.genre,
      playing: Number(r.playing),
      visits: r.visits === null ? null : Number(r.visits),
      sorts: r.sorts ?? [],
      bestRank: r.best_rank,
    });
  }
  return [...runs.values()].sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
}
