# Slop Factory: rules for Claude

This repo is Slop Factory HQ, Kayden's hub for AI-run projects. The live PRD is the
source of truth: https://claude.ai/artifact/UMnPYbvAYPmei6avbcwxLU

## Words we use
- **District**: a numbered project. District 1 = Roblox games (active). District 2 =
  kitchen-gadget dropshipping (backlog: don't touch unless Kayden asks).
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

## Secrets
- `.env` holds `SUPABASE_URL` and `SUPABASE_SERVICE_KEY`. Never print, log or commit it.
- Make sure no `ANTHROPIC_API_KEY` is set, so Claude Code bills Kayden's Pro plan, not the API.

## Commands
| Command | What it does |
|---|---|
| `npm run check` | Checks the Supabase connection (writes and reads a test row) |
| `npm run tables:check` | Inserts, reads and deletes a sample row in every table |
| `npm run collect` | Pulls top and rising Roblox games and saves a snapshot |
| `npm run trends` | Compares snapshots and reports rising games and spreading mechanics |
| `npm run scan` | The daily scan: collect, detect trends, write the daily note (`--no-db` for local only) |
| `npm run tiktok:probe` | Tests whether TikTok trend data can be read automatically |
| `npm test` | Runs the offline tests (no accounts needed) |

## Layout
- `src/lib/`: env loading and the Supabase client
- `src/collector/`: Roblox data collector and TikTok probe
- `src/trends/`: trend detector and mechanic tagging
- `src/scripts/`: command-line entry points
- `supabase/migrations/`: SQL for the database tables
- `tests/`: offline tests with fake data
- `docs/`: checkpoint log
