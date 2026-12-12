# At home: what Kayden needs to do

Checkpoints 2–6, 8, 10 and 12 (everything Claude can do) are written and pass 78 offline tests. They haven't touched your real
Supabase or Roblox yet, because that needs checkpoint 1 done on your computer.
This should take about 20–30 minutes. Everything here is free.

## Checkpoint 1: set up external tools

You already made the GitHub repo (KaydenKamberi/slop-factory). Here's the rest:

1. **Install Git.** Get it from git-scm.com, then click through the installer with the default options.
2. **Install Node.js (LTS).** Get the LTS version from nodejs.org. Check it worked by typing `node -v` in PowerShell
   (it should say v20 or higher).
3. **Clone the repo.** In PowerShell, go to wherever you keep projects and run:
   ```powershell
   git clone https://github.com/KaydenKamberi/slop-factory
   cd slop-factory
   npm install
   npm test
   ```
   `npm test` should end with `# pass 78` and `# fail 0`. If it does, the code arrived safely.
4. **Make the Supabase project.** On supabase.com, create a new project called `slop-factory`
   on your existing account, on the free plan. Save the database password somewhere safe.
   - Heads-up: the free plan allows 2 active projects. If you already have 2, pause one
     first or tell Claude. Don't upgrade.
5. **Create the tables.** In the Supabase project, open **SQL Editor**, then **New query**. Paste in the whole
   of `supabase/migrations/0001_idea_factory.sql` from the repo and press **Run**.
   It should say "Success. No rows returned". It's safe to run again if you're unsure.
6. **Copy the keys.** Go to **Project Settings**, then **API** (or **API Keys**) and copy:
   - the **Project URL**
   - the **service_role** key (newer projects call it the **secret** key, starting `sb_secret_`).
     This key gets past all security, so keep it private and never paste it into chats or GitHub.
7. **Make the `.env` file.** In the repo folder:
   ```powershell
   copy .env.example .env
   notepad .env
   ```
   Fill in `SUPABASE_URL=` and `SUPABASE_SERVICE_KEY=`, then save. `.gitignore` already keeps it
   out of GitHub.
8. **Make the Roblox Open Cloud key** (for uploading the games' pixel-art icons and thumbnails).
   The key must belong to the **Slop Factory Games group**, not to your own account. A personal
   key can't upload to the group, and a key can't be moved later.
   - **Your sister (the group owner)** either makes the key herself, or first goes to the group's
     **Configure** page, **Roles**, and turns on **Create group API keys** for your admin role.
   - Then go to create.roblox.com, switch the creator at the top of the Creator Dashboard to
     **Slop Factory Games**, open the **API Keys** page, and click **Create API Key**.
     Name it `SLOP_FACTORY_ASSETS`.
   - Under **Access Permissions** add **Assets API** with **Read** and **Write**. Nothing else.
   - If it asks for allowed IP addresses, add your home IP (search "what is my IP"). If your IP
     changes a lot, `0.0.0.0/0` allows any address. That's less safe (anyone with the key
     could upload to the group), so only use it if you have to, and keep the key secret.
   - Click **Save & Generate Key** and copy it straight away. It's only shown once.
   - Put it in `.env` as `ROBLOX_OPEN_CLOUD_KEY=`, and the group's number (from its URL,
     `roblox.com/communities/<number>/...`) as `ROBLOX_GROUP_ID=`.
   - Like the Supabase key: never paste it into chats or GitHub. It's free. Uploaded images
     go through Roblox moderation before they show up.
9. **Put the Tower online with Vercel** (so you can open it on your phone or any computer).
   - Pick a **Tower password**: 12+ characters, like a short sentence. Save it somewhere safe.
   - On vercel.com, click **Add New**, then **Project**, and import `KaydenKamberi/slop-factory`.
     If it isn't listed, click **Adjust GitHub App Permissions** and give Vercel that repo.
   - **Framework Preset: Other.** Leave the build settings alone (`vercel.json` handles them).
   - Under **Environment Variables**, add exactly these three:
     `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` (same values as your `.env`), and `TOWER_PASSWORD`.
     Don't add the Roblox key or any Anthropic key; the Tower doesn't need them.
   - Click **Deploy**. When it's done, open the `…vercel.app` link and sign in with the
     password. On your phone, use **Share**, then **Add to Home Screen** to get an app icon.
   - It redeploys by itself whenever `main` changes on GitHub. Without the password set,
     the site stays locked and says so.
   - Free on Vercel's Hobby plan, which is meant for personal, non-commercial projects.
     The Tower is your private dashboard, but if Vercel ever says your use counts as
     commercial, the options are Pro ($20/month) or a free private link through Tailscale.
10. **Install Claude Code** and sign in with your Pro account. In PowerShell, run
   `echo $env:ANTHROPIC_API_KEY`. It should print nothing. If it prints a key, remove it
   (Windows: Settings, then Environment Variables), or Claude Code would bill the API instead of Pro.
11. **Hand back to Claude.** Open Claude Code in the `slop-factory` folder and say:
   > checkpoint 1 done. Checkpoints 2–6, 8, 10 and 12 were built ahead offline; read docs/checkpoints.md and run the live checks.

## What Claude Code will do next (you just watch)

| Step | Command | What "good" looks like |
|---|---|---|
| Checkpoint 2 live | `npm run check` | ✅ wrote, read and deleted a test row |
| Checkpoint 3 live | `npm run tables:check` | ✅ for all 6 tables |
| Checkpoint 4 live | `npm run collect` | A few hundred games saved, plus a top-5 list with links |
| Checkpoint 4 live | `npm run tiktok:probe` | Either works, or says "Roblox data only" (the PRD's plan B) |
| Checkpoint 5 live | `npm run trends` | Top games now; "rising" needs a 2nd collect about 24h later |
| Checkpoint 6 live | `npm run scan` | A short daily note printed and saved to `daily_notes` |
| Checkpoint 12 live | `npm run schedule:install`, then `npm run schedule:run -- daily` | Two tasks under "SlopFactory" in Task Scheduler; a new line in `logs/daily-scan.log` |
| Checkpoint 10 live | `npm run tower`, then your Vercel link | The HQ map at http://127.0.0.1:4321 and on your `…vercel.app` link (after signing in), with today's note in the Tower |

**One thing only you can do:** after `npm run collect`, open 2–3 of the printed roblox.com
links and check the player counts are roughly the same (they change by the minute, so
close is fine). That's the checkpoint 4 spot-check.

Installing the schedule early means the daily scans pile up on their own while you do
checkpoint 7 over time. Want to see the Tower right now, before there's real data? Run
`npm run tower -- --demo` (made-up sample data, no Supabase needed).

## Your checkpoints (do them whenever you like)

**7. Review the first daily scans.** The scan runs by itself every day at 5pm. After 3–5 days,
open the Tower (`npm run tower`) or read `daily_notes` in Supabase. Tell Claude Code what's
**useful**, what's **wrong** (a game marked rising that isn't, a wrong mechanic tag) and
what's **missing**. Claude tunes the rules from that.

**9. Review the first weekly briefs.** Once there are 3+ daily notes, try
`npm run briefs -- --dry-run` (writes and checks briefs, saves nothing), then `npm run briefs`.
After that they arrive every Sunday at 5:30pm. Would you build any of them? Tell Claude Code
what to change; the brief rules live in `src/briefs/prompt.js`.

**11. Try the Tower.** Open your Vercel link (or `npm run tower` on your PC), click the Tower, and approve or reject a brief.

**13. Final sign-off.** After a few days of automatic runs (`npm run schedule:status` shows
the last results), approve the first brief. That becomes game 1.

## Things to watch for
- **Roblox may have renamed its charts.** The collector reports any it couldn't find and
  carries on. If it gets zero games, it saves details to `data/debug/` for Claude to fix.
- **Run the scan around the same time each day.** Player counts swing a lot between
  morning and evening, so same-time comparisons are fairest.
- **Supabase pauses free projects after a week without use.** The daily scan will keep it
  awake once it's running. If it pauses before then, click Restore in Supabase.
- **Your PC needs to be on (and you logged in)** for the scheduled runs. If it's asleep at
  5pm, the scan runs as soon as it wakes up.
- **The weekly briefs use your Claude Pro plan** through Claude Code, so they count toward
  your usage, but there's no extra cost. If `ANTHROPIC_API_KEY` is set, the brief writer ignores it.
- **Costs: none so far.** GitHub, Supabase free, Node, Roblox's public data and Claude Pro
  are all already covered.
