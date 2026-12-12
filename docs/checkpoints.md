# Idea factory checkpoints

| # | Checkpoint | Who | Status |
|---|---|---|---|
| 1 | Set up external tools | Kayden | Done, except the Roblox Open Cloud key (waiting on the group, 100 Robux) |
| 2 | Project skeleton | Claude | Done; live check passed Dec 11 |
| 3 | Supabase tables | Claude | Done; live check passed Dec 11 |
| 4 | Roblox data collector | Claude | Live run passed Dec 11; Kayden's player-count spot-check still to do |
| 5 | Trend detector | Claude | Runs live; first real rising/falling comparison comes with the Dec 12 scan |
| 6 | Daily scan command | Claude | Done; live run passed Dec 11 |
| 7 | Review the first daily scans | Kayden | Doing it over time (Kayden said to keep building meanwhile) |
| 8 | Weekly brief writer | Claude | Built and tested offline; live run needs 3+ daily notes (has 1) |
| 9 | Review the first weekly briefs | Kayden | Not started |
| 10 | Tower: daily brief tab | Claude | Live data works on Kayden's PC; online Tower deployed by Kayden, not checked by Claude |
| 11 | Try the Tower | Kayden | Not started |
| 12 | Automatic schedule | Claude | Done; installed and trigger test passed Dec 11 |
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

### 2026-12-11: checkpoint 6 built ahead
**6. Daily scan command**: `npm run scan` collects a snapshot, detects trends against
the last 14 days, checks whether TikTok is readable, saves mechanic counts, and writes
one `daily_notes` row per day (dated in San Diego time; a second run the same day
replaces it). The note has a short summary (rising games, falling count, spreading
mechanics, biggest game overall, sources) plus the full top games, rising games with
evidence and links, and mechanic counts. A local copy goes to `data/notes/`.
Tested: full run with a fake collector and in-memory store; first-ever scan; TikTok
probe on, off and broken; zero games stops before writing; the evening UTC date
rollover; and the note inserted into the real `daily_notes` table (re-run replaces it).

PRD check (shop module added to the template depot on Dec 11): no changes needed to
checkpoints 2–6. It applies when the depot is built.

Test totals: 36 offline tests, all passing (`npm test`).

### 2026-12-11: checkpoints 8, 10 and 12 built ahead
Kayden is doing checkpoint 7 over time and asked to keep building.

**8. Weekly brief writer**: `npm run briefs` gathers the last 7 daily notes into one
context (rising games with days rising and evidence, mechanics, big games, depot
templates, rules), asks Claude Code headless (`claude -p`, Pro plan; `ANTHROPIC_API_KEY`
is stripped so it can never bill the API) for 3–5 briefs, checks them, and saves them as
`pending`, plus a `weekly_reports` row with "big games worth a look". If the checks fail,
the errors go back to the writer once more; if it still fails, nothing is saved.
Checks: all fields present; 3–5 briefs; one-line core loop; complexity Low/Medium/High and
all Low while fewer than 3 games are built; templates only from the depot; title/theme
can't reuse a charted game's name; 2+ evidence items, each pointing at a real game or
mechanic from the notes, with a number, and numbers about a game must match its data.
`--dry-run`, `--from-file=` and `--context` help when writing or checking by hand.
New table: `weekly_reports` (added to `0001_idea_factory.sql`, which hasn't been run yet).
Tested: 17 tests with a fake writer (good draft, every failure type, retry with errors,
give-up path, too few notes), a fake `claude` program (JSON output, API key stripped),
and inserts into the real tables.

**10. The Tower**: `npm run tower` serves Slop Factory HQ on http://127.0.0.1:4321 (this
computer only; the Supabase key stays on the server). A pixel-art isometric wasteland in
greyscale: the panopticon Tower with a sweeping searchlight and a red light that blinks
while briefs wait, District 1's seven factories (smoke only while a factory's handoff is
`running`; hazard stripes on the idea factory when briefs wait), dead trees, ash. No HUD:
clicking the Tower opens the daily brief tab: today's summary, briefs waiting with
Approve/Reject and an optional note, rising games with evidence, mechanics, top games,
big games worth a look, recent decisions. `--demo` uses made-up data.
Safety: approve/reject only from the Tower page (custom header + same-origin check), a
brief can only be decided once, strict content security policy, no path escapes.
Tested: 6 server tests, plus a real headless Chrome run on demo data: map draws, Tower
opens, Approve updated the brief, no console errors.

**12. Automatic schedule**: `npm run schedule:install` registers two Windows Task Scheduler
tasks under `\SlopFactory\` (no admin): Daily Scan at 17:00 and Weekly Briefs on Sundays
at 17:30 (change with `--daily-at=`, `--weekly-day=`, `--weekly-at=`). They run as Kayden
while logged in, catch up after sleep, run on battery, and stop after an hour. Each runs a
`.cmd` wrapper that logs to `logs/`. `schedule:run -- daily|weekly` triggers one now,
`schedule:status` shows last/next runs, `schedule:remove` deletes them.
Tested: 7 tests on the generated commands (quoting, settings, times) and the wrappers.
Not tested: the real install, which needs Windows. A PowerShell syntax check was skipped
because downloading PowerShell into the workspace was blocked.

Test totals: 66 offline tests, all passing (`npm test`).

### 2026-12-11: house UI style kit (Kayden's call)
Kayden picked the look for every game's UI from reference videos of top simulator games.
It's now a skill every factory loads: `.claude/skills/roblox-ui-style/SKILL.md` (rules,
screen layouts, theming, checklist), with `depot/ui-kit/UIStyle.luau` (colours, sizes,
fonts, block/text/icon builders, bob/pulse/wiggle/spin/glint motion), the pixel-art icon
kit `src/ui-kit/` + `npm run icons` (PNG/SVG, no dependencies), and the 5 approved
mockups in `docs/ui-style/mockups/`.
Idea factory: every brief now needs a `ui_theme` (shop title, original mascot, corner
decoration, accent colour), checked like the other fields, saved in a new
`briefs.ui_theme` column and shown on the Tower's brief cards.
New setup step for Kayden: a group Open Cloud key (`ROBLOX_OPEN_CLOUD_KEY`) so the
publish factory can upload icons (see `docs/AT-HOME.md`).
Tested: 5 new tests (icon outlines and shading, real PNG/SVG output, ui_theme checks,
the new column). Not tested: `UIStyle.luau` in Studio, and a Luau type check, because
downloading the Luau analyzer into the workspace was blocked.

Test totals: 71 offline tests, all passing (`npm test`).

### 2026-12-11: the Tower goes online on Vercel (Kayden's call)
Kayden wants to open the Tower away from his PC, and already uses Vercel. The same
server code now runs as one Vercel function (`api/index.js`, `vercel.json`): every path is
sent to it, it serves the HQ page and the API, and the Supabase key stays in Vercel's
environment variables. Everything (page, scripts, data, approve/reject) sits behind a
password login (`TOWER_PASSWORD`, 12+ characters): a signed HttpOnly, SameSite=Strict,
Secure cookie for 30 days, growing delays after 5 wrong guesses, sign-out button, and the
site refuses to run at all without a password. `vercel-static/robots.txt` keeps it out of
search engines. Local `npm run tower` is unchanged (no login unless `--login`).
Tested: 7 new tests (redirects to login, 401 on data, wrong/right password, cookie flags,
forged and expired cookies, Vercel's `?__path=` routing, sign-out, guess delays, locked
without a password), plus a real `vercel build` of the repo and a run of the built
function with Vercel's routing. Not tested: a real deploy, which needs Kayden's Vercel
account (at-home step 9).

Test totals: 78 offline tests, all passing (`npm test`).

### 2026-12-11: live checks on Kayden's PC
Checkpoint 1 is done except the Roblox Open Cloud key (at-home step 8), postponed until the
Slop Factory Games group exists. `ANTHROPIC_API_KEY` is not set.
Passed live: `npm run check`; `tables:check` (all 7 tables); `collect` (528 games, all 6
charts found); `trends` (one day of data, so nothing to compare yet); `scan` (note saved for
Dec 11); `schedule:install` and a triggered daily scan (exit code 0); the local Tower's page
and data. `tiktok:probe` says TikTok isn't readable, so scans use Roblox data only.
Not checked: the online Tower, the Tower in a browser on real data, and weekly briefs.

Two bugs found and fixed:
- **Rate limits**: the second collection in a few minutes failed with HTTP 429 because
  retries gave up after about 6 seconds. The collector now waits for the reset time Roblox
  sends (up to 65 seconds).
- **Loading snapshots**: pages of 1,000 rows were ordered only by scan time, which every
  row in a scan shares, so rows could be skipped or repeated. They're now also ordered by
  id. Checked live with 3 scans (1,584 rows): 528 unique games in each.

Test totals: 80 offline tests, all passing (`npm test`).
