# Slop Factory HQ

Kayden's hub for AI-run projects. This repo currently holds **District 1's idea factory**:
it scans Roblox for top and rising games, spots which mechanics are spreading, and
(soon) writes weekly game briefs for approval at the Tower.

- Rules for Claude: [CLAUDE.md](CLAUDE.md)
- Checkpoint progress: [docs/checkpoints.md](docs/checkpoints.md)
- What to do at your computer next: [docs/AT-HOME.md](docs/AT-HOME.md)

## Quick start

```bash
npm install
cp .env.example .env      # then fill in SUPABASE_URL and SUPABASE_SERVICE_KEY
npm test                  # offline tests, no accounts needed
npm run check             # Supabase connection
npm run tables:check      # every table works
npm run collect           # pull a Roblox snapshot
npm run trends            # what's rising (needs 2+ snapshots about a day apart)
npm run scan              # the daily scan: all of the above + the daily note
npm run briefs            # this week's game briefs (needs 3+ daily notes)
npm run tower             # Slop Factory HQ at http://127.0.0.1:4321 (--demo for sample data)
npm run schedule:install  # run the scan daily and briefs weekly (Windows)
```

Database tables live in `supabase/migrations/0001_idea_factory.sql`. Paste it into the
Supabase SQL Editor and run it once.
