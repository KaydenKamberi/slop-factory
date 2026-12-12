# Slop Factory: rules for Claude

This repo is Slop Factory HQ, Kayden's hub for AI-run projects. The live PRD is the
source of truth: https://claude.ai/artifact/UMnPYbvAYPmei6avbcwxLU

## Words we use
- **District**: a numbered project. District 1 = Roblox games (active). District 2 =
  kitchen-gadget dropshipping (backlog: don't touch unless Kayden asks). District 3 = Shorts
  Studio, "Would You Survive This Job?" 3D shorts for @SurviveThisJob (planned). Its live PRD:
  https://claude.ai/artifact/2ptxToJF25XjymtXuEyu5j (snapshot in `docs/district3-prd.md`).
- **Factory**: a team of agents with one job. **Manager**: the lead agent of a factory.
- **The Tower**: Kayden's hub page where he approves things.

## How we build
- Checkpoints are numbered linearly (1, 2, 3...). Never 1b or 4c.
- Build and test as far as you can, then stop at the next checkpoint that needs Kayden
  and report what you built and how you tested it.
- Keep costs near zero. Use free tiers and flag anything that costs money before using it.
- Factories run one at a time, each as a separate Claude Code run, reading and writing a
  short handoff record in Supabase (`handoffs` table).
- When a decision is made, update the PRD.

## Roblox code rules
- GitHub + Rojo own every Roblox script. Edit Luau as files, never directly in Studio.
- The Studio MCP is only for the map, part-built models, UI layout and playtesting.
- The server controls currency, purchases and rewards; the client only asks.
- Original characters and creatures only. No one else's IP.

## Game UI
- Every game's UI follows the house style: read `.claude/skills/roblox-ui-style/SKILL.md`
  before designing, building or reviewing any UI. Build with `depot/ui-kit/UIStyle.luau`,
  make icons with `npm run icons`, and match `docs/ui-style/mockups/`.

## Secrets
- `.env` holds `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `ROBLOX_OPEN_CLOUD_KEY` and `ROBLOX_GROUP_ID`.
  Never print, log or commit it.
- The online Tower (Vercel) gets only `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` and `TOWER_PASSWORD` (12+ characters)
  in Vercel's Environment Variables. Without the password it stays locked.
- Make sure no `ANTHROPIC_API_KEY` is set, so Claude Code bills Kayden's Pro plan, not the API.

## Commands
| Command | What it does |
|---|---|
| `npm run check` | Checks the Supabase connection (writes and reads a test row) |
| `npm run tables:check` | Inserts, reads and deletes a sample row in every table |
| `npm run collect` | Pulls top and rising Roblox games and saves a snapshot |
| `npm run trends` | Compares snapshots and reports rising games and spreading mechanics |
| `npm run scan` | The daily scan: collect, detect trends, write the daily note (`--no-db` for local only) |
| `npm run briefs` | Weekly briefs via Claude Code headless, checked, saved as pending (`--dry-run`, `--from-file=`, `--context`) |
| `npm run tower` | Slop Factory HQ + the Tower on http://127.0.0.1:4321 (`--demo` for sample data, `--login` to test the password login) |
| `npm run schedule:install` / `:run -- daily\|weekly` / `:status` / `:remove` | Windows Task Scheduler for the daily scan and weekly briefs |
| `npm run tiktok:probe` | Tests whether TikTok trend data can be read automatically |
| `npm run icons` | Writes the pixel-art UI icons to `assets/icons/` (PNG + SVG; `-- coin gem` for some) |
| `npm test` | Runs the offline tests (no accounts needed) |

## Layout
- `src/lib/`: env loading and the Supabase client
- `src/collector/`: Roblox data collector and TikTok probe
- `src/trends/`: trend detector and mechanic tagging
- `src/scan/`: the daily scan
- `src/briefs/`: weekly brief context, prompt, checks and runner (`depot.js` lists the depot templates)
- `src/tower/`: the Tower server, login (`auth.js`), data stores and the HQ page (`public/`)
- `api/index.js` + `vercel.json`: the online Tower on Vercel (one function, password login; `vercel-static/` only holds robots.txt)
- `src/schedule/` + `scripts/windows/`: Task Scheduler setup and run wrappers
- `src/ui-kit/`: pixel-art icon definitions and PNG export for the UI style
- `depot/ui-kit/`: `UIStyle.luau`, the Roblox side of the UI style (colours, fonts, helpers)
- `src/scripts/`: command-line entry points
- `supabase/migrations/`: SQL for the database tables
- `tests/`: offline tests with fake data
- `docs/`: checkpoint log, at-home steps, UI mockups (`docs/ui-style/`)
- `.claude/skills/roblox-ui-style/`: the house UI style every factory follows
