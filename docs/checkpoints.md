# Idea factory checkpoints

| # | Checkpoint | Who | Status |
|---|---|---|---|
| 1 | Set up external tools | Kayden | Repo created; rest to do at home |
| 2 | Project skeleton | Claude | Built; live Supabase check waiting on checkpoint 1 |
| 3 | Supabase tables | Claude | Built and tested offline; live check waiting on checkpoint 1 |
| 4 | Roblox data collector | Claude | Built and tested offline; live run waiting on checkpoint 1 |
| 5 | Trend detector | Claude | Built and tested offline with fake data |
| 6 | Daily scan command | Claude | Not started |
| 7 | Review the first daily scans | Kayden | Not started |
| 8 | Weekly brief writer | Claude | Not started |
| 9 | Review the first weekly briefs | Kayden | Not started |
| 10 | Tower: daily brief tab | Claude | Not started |
| 11 | Try the Tower | Kayden | Not started |
| 12 | Automatic schedule | Claude | Not started |
| 13 | Final sign-off | Kayden | Not started |

## Log

### 2026-12-11: checkpoints 2–5 built ahead, from Claude's cloud workspace
Kayden was away from his computer, so checkpoints 2–5 were written and tested offline
before checkpoint 1 was finished. None of them has touched real Supabase or Roblox yet.

**2. Project skeleton**: folders, `.gitignore` (keeps `.env` out), `.env.example`,
`CLAUDE.md`, env loader that warns if `ANTHROPIC_API_KEY` is set, Supabase client, and
`npm run check` (writes, reads and deletes a row in `connection_checks`).
Tested: the missing-`.env` error message. Live check waits on checkpoint 1.

**3. Supabase tables**: `supabase/migrations/0001_idea_factory.sql` with
`connection_checks`, `game_snapshots`, `daily_notes`, `trending_mechanics`, `briefs`,
`handoffs`. Row Level Security is on everywhere with no public policies, so only the
service key gets in. `npm run tables:check` does the live insert/read/delete.
Tested: the real SQL ran (twice, to prove it's safe to re-run) on a local Postgres
(PGlite); every table passed insert, read and delete; bad values (made-up complexity,
unknown stage, negative players) are rejected.

**4. Roblox data collector**: `npm run collect` reads Roblox's public charts (Explore
API: Trending, Up-and-Coming, Top Playing Now, Top Earning, Top Revisited, Top Rated),
merges them, then gets exact player counts, visits, genre and dates from the Games API.
Saves to Supabase and a local JSON copy, then prints the top 5 with links to spot-check.
`npm run tiktok:probe` tests whether TikTok trend data is readable without logging in.
Tested: against fake Roblox responses (paging, merging, fallback when a chart fails,
retries on rate limits, 50-per-call batching, database round-trip). Not yet run live:
Claude's workspace can't reach roblox.com.

**5. Trend detector**: `npm run trends` compares the latest snapshot with the one
closest to 24h earlier. Rising = +25% players and +100 players (games over 300 players);
falling = −25%; also flags new chart entries, games that dropped off, rise streaks and
chart placement as evidence. Tags each game's genre and mechanics (fishing, clicking,
pets, merging, obby, tycoon and more) and counts which mechanics are spreading.
`--save` writes counts to `trending_mechanics`.
Tested: fed fake rising and falling data over 3 days; it flagged exactly the right
games, ignored tiny and small-gain games, and counted fishing as the spreading mechanic.

Test totals: 28 offline tests, all passing (`npm test`).
