// Saves and loads snapshots. Supabase is the main store; a local JSON copy is
// always written too, so a run is never lost if the database is unreachable.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { snapshotToRows, rowsToSnapshots } from './roblox.js';

export const LOCAL_DIR = fileURLToPath(new URL('../../data/snapshots/', import.meta.url));

export function saveLocal(snapshot, dir = LOCAL_DIR) {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${snapshot.capturedAt.replace(/[:.]/g, '-')}.json`);
  writeFileSync(file, JSON.stringify(snapshot, null, 2));
  return file;
}

export function loadLocal({ dir = LOCAL_DIR, sinceDays = 14, now = new Date() } = {}) {
  let files = [];
  try {
    files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  } catch {
    return [];
  }
  const cutoff = now.getTime() - sinceDays * 864e5;
  return files
    .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')))
    .filter((s) => new Date(s.capturedAt).getTime() >= cutoff)
    .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
}

export async function saveToSupabase(db, snapshot) {
  const rows = snapshotToRows(snapshot);
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from('game_snapshots').insert(rows.slice(i, i + 500));
    if (error) throw new Error(`Saving snapshot to Supabase failed: ${error.message}`);
  }
  return rows.length;
}

export async function loadFromSupabase(db, { sinceDays = 14, now = new Date() } = {}) {
  const since = new Date(now.getTime() - sinceDays * 864e5).toISOString();
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from('game_snapshots')
      .select('run_id, captured_at, universe_id, root_place_id, name, description, creator_name, genre, playing, visits, sorts, best_rank')
      .gte('captured_at', since)
      .order('captured_at', { ascending: true })
      .order('id', { ascending: true }) // a run's rows share one time; without this, pages can skip or repeat rows
      .range(from, from + 999);
    if (error) throw new Error(`Loading snapshots failed: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) break;
  }
  return rowsToSnapshots(rows);
}
