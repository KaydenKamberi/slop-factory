// Sample rows for every table. Used by the offline test and the live table check,
// so both prove the exact same thing.
import { randomUUID } from 'node:crypto';

export function sampleRows() {
  const runId = randomUUID();
  return {
    connection_checks: { note: 'table check' },
    game_snapshots: {
      run_id: runId,
      universe_id: 1,
      root_place_id: 2,
      name: 'TEST Fishing Simulator',
      genre: 'Simulator',
      playing: 1234,
      visits: 99999,
      sorts: ['top-trending'],
      best_rank: 3,
    },
    daily_notes: {
      note_date: '1999-01-01',
      summary: 'TEST note',
      top_games: [{ name: 'TEST', playing: 1 }],
      sources: { roblox: true, tiktok: false },
    },
    trending_mechanics: {
      as_of: '1999-01-01',
      mechanic: 'fishing',
      game_count: 4,
      rising_count: 2,
      change: 1,
    },
    briefs: {
      week_of: '1999-01-04',
      title: 'TEST brief',
      theme: 'Deep sea',
      core_loop: 'Catch fish, sell fish, buy a better rod',
      twist: 'Fish evolve',
      templates: ['leaderstats', 'click-to-gain'],
      complexity: 'Low',
      evidence: [{ signal: 'TEST' }],
    },
    weekly_reports: {
      week_of: '1999-01-04',
      summary: 'TEST report',
      big_games: [{ name: 'TEST', avgPlaying: 1000 }],
      mechanics: [{ mechanic: 'fishing', risingDays: 3 }],
      days_used: 5,
    },
    handoffs: {
      game: 'TEST game',
      stage: 'idea',
      status: 'queued',
      inputs: { brief: 'TEST' },
    },
  };
}

export const TABLES = Object.keys(sampleRows());
