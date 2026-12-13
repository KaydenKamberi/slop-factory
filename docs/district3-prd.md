# Slop Factory: Shorts Wing PRD

Dec 12, 2026 · @Kayden

> Snapshot of the live PRD, which is the source of truth: https://claude.ai/artifact/2ptxToJF25XjymtXuEyu5j

## Overview

District 3 turns one job idea into a finished, captioned 3D Short for YouTube Shorts and TikTok, with Kayden approving twice: once on the script and once on the final cut. The first series is **Would You Survive This Job?**: real, weird historical jobs told in second person in 60 to 70 seconds, ending on a question. Episodes run past one minute so they qualify for TikTok's Creator Rewards, which only pays for videos at least 1 minute long (decided Dec 12). The village series is backlogged.

**Budget.** About $100 a month, all of it on the Claude Max plan. Every other tool must be free: Blender, FFmpeg, a local text-to-speech model, Supabase's free tier, and free music and sound-effect libraries.

**Scope for version 1.**

- In: idea and research, script, voiceover, word-timed captions, Blender renders from a reusable asset library, assembly, a review queue on the Tower, and a ready-to-post package.
- Out: automatic public posting (both platforms lock unaudited apps to private, see Posting Dock), the village series, paid voice or video AI, and AI-generated images.

**Success measures.**

- Pilot: the leech collector episode is finished end to end and Kayden would post it.
- Target pace: 3 episodes a day (21 a week), rendered overnight in about 4.5 to 6 hours. This holds only if each episode costs under about 4% of the weekly Max limit, so the pace ramps up as the asset library grows.
- Month 2: 10 or more episodes posted, with view stats tracked per episode.

## How it fits Slop Factory HQ

District 3 follows the same rules as District 1 (Roblox) in `CLAUDE.md`, so nothing about the tower changes shape. District 2 (dropshipping) stays backlogged.

| Existing piece | How District 3 uses it |
| --- | --- |
| Factories with a Manager | Ten factories, each a separate Claude Code run, API call or plain script, one job each |
| `handoffs` table in Supabase | Each factory reads its input and writes a short handoff for the next one |
| The Tower | New "Shorts" tab: approve scripts, watch final cuts, download ready-to-post packages |
| `claude -p` on the plan, no `ANTHROPIC_API_KEY` | Same: creative steps bill the Max plan, never the API |
| Windows Task Scheduler | Runs the overnight queue on Kayden's PC |
| Linear checkpoints | District 3 checkpoints start at 1 in their own log, `docs/district3-checkpoints.md` |

**Where files live.** Videos, audio and renders are too big for Supabase's free storage, so they stay on Kayden's PC under `district3/episodes/<episode-id>/`. Supabase holds only rows: episode status, file paths, costs and stats.

**New code** goes in `src/shorts/` (one folder per factory), Blender scripts in `depot/blender/`, and reusable models in `depot/assets/`.

## The factories

The district has nine factories plus a later tenth. Four call Claude on every episode (QA only lightly), the Asset Vault calls it only for new assets, and the rest are plain scripts that cost no usage.

| # | Factory | Job | Uses Claude | Output |
| --- | --- | --- | --- | --- |
| 1 | Job Scout (new) | Picks the next job, researches it, keeps the facts with their sources | Yes, with web search | `brief.json`: job, era, hook angle, 5+ sourced facts |
| 2 | Script Station | Writes the 60 to 70 second script in the fixed series template | Yes | `script.json`: lines, on-screen text, title, caption, hashtags |
| 3 | Voice Booth | Reads the script aloud, then times every word | No | `voice.wav` + `words.json` (start and end of each word) |
| 4 | Storyboard Desk (new) | Matches each line to a shot, timed to the voice, using vault assets | Yes | `shots.json`: shot list with camera, assets, start and end times |
| 5 | Asset Vault | Stores reusable characters, props and sets; builds missing ones | Only for new assets | `.blend` files in `depot/assets/` + a catalog table |
| 6 | Render Factory | Builds each shot in Blender from `shots.json` and renders it | No | One vertical clip per shot |
| 7 | Assembly Line | Joins clips, voice, music, sound effects, captions and the title card | No | `final.mp4`, 1080×1920 |
| 8 | QA Inspector (new) | Checks length, sound, caption timing and black frames, then looks at stills | Light (a contact sheet of stills) | Pass, or a fix list sent back to one factory |
| 9 | Posting Dock | Packages the approved video for posting | No | Video + caption + hashtags on the Tower, ready to post |
| 10 | Scoreboard (later) | Pulls views and likes per episode, feeds what works back to Job Scout | Light | Stats rows per episode |

**Two approval gates on the Tower.** Gate 1 is the script (after factory 2), because a bad script wastes everything downstream. Gate 2 is the final cut (after factory 8).

**Why the voice comes before the render.** You listed rendering before the voiceover. Swapping them lets every shot last exactly as long as its line is spoken, so nothing has to be stretched or cut later.

**Why three factories are new.**

- **Job Scout.** This series sells itself as true history. Keeping research separate means every fact in a script traces to a source, and Script Station can't invent any.
- **Storyboard Desk.** It turns words into a shot list the renderer can run with no thinking. That keeps Claude out of the render step, which is where usage would explode.
- **QA Inspector.** Catches broken videos before they reach you, so the Tower only shows cuts worth watching.

**Keeping usage low.** Render, Assembly and Voice are plain scripts. Claude writes a JSON shot list, not Blender code, for every episode after the first few. Claude only writes Blender code when the Storyboard Desk asks the Asset Vault for something it doesn't have yet, so costs fall as the vault grows.

## How an episode moves

Job Scout → Script Station → **Gate 1 (Kayden approves the script)** → Voice Booth → Storyboard Desk (↔ Asset Vault) → Render Factory → Assembly Line → QA Inspector → **Gate 2 (Kayden approves the cut)** → Posting Dock → Scoreboard (later, feeds back into Job Scout)

Each episode is one row in `episodes`, and its status moves one step each time a factory finishes: idea, researched, scripted, script approved, voiced, storyboarded, rendered, assembled, checked, cut approved, posted. A factory only picks up episodes in the status just before its own, so a crash never skips a step. A rejected script or a QA failure sends the episode back one step with a note.

## What you need for each step

Everything below is free except the Max plan. Two accounts are new: Pixabay (music and sound effects) and, later, a Google Cloud project for the Scoreboard.

| Factory | Install or connect | Cost | Notes |
| --- | --- | --- | --- |
| All | Supabase (already set up): add the District 3 tables | Free tier | Rows only, no video files |
| All | Claude Code on the Max plan, signed in, no `ANTHROPIC_API_KEY` | $100/month | Same rule as District 1 |
| 1 Job Scout | Claude API with web search, on the Max plan's API credits | Included | Saves source links with each fact |
| 3 Voice Booth | Python 3.11, Kokoro (local text-to-speech), faster-whisper (word timing) | Free, open source | Runs on your PC; no voice service account needed |
| 5 Asset Vault, 6 Render | Blender 5.3 (installed Dec 12), run headless from the command line | Free | Runs on the laptop overnight; Three.js is the fallback if it's too slow |
| 7 Assembly Line | FFmpeg on your PATH | Free | Burns in captions, mixes audio |
| 7 Assembly Line | Pixabay music and sound effects, downloaded into `depot/audio/` | Free | Keep the license page for each track |
| 9 Posting Dock | Nothing for version 1 | Free | You post from your phone |
| 10 Scoreboard | Google Cloud project with YouTube Data API (read-only stats) | Free quota | Later checkpoint |

**Why posting stays manual.** Both platforms lock automated uploads from unaudited apps to private. YouTube makes every API upload from an unverified project private ([YouTube API docs](https://developers.google.com/youtube/v3/docs/videos/insert)), and TikTok does the same for unaudited clients ([TikTok Content Posting API](https://developers.tiktok.com/doc/content-posting-api-get-started)). Passing either audit takes a real product with many users, not a personal script, so version 1 ends with a package you post in about a minute per platform.

**Max plan API credits (decided Dec 12).** The Max plan includes monthly Claude API credits that don't touch your chat or Claude Code limits. Job Scout and Script Station run on those credits, freeing plan usage for asset building. They use their own key, SHORTS\_API\_KEY in .env, called only by those two factories. ANTHROPIC\_API\_KEY stays blocked so Claude Code keeps billing the plan. Set a monthly spending cap in the Claude Console.

**Kayden's laptop.** Intel Core Ultra 5 225U, 16 GB RAM, built-in Intel Graphics, 238 GB storage with about 100 GB free (cleared Dec 12).

- **Free space is solved.** Blender, the voice and timing models, music and renders need roughly 10 to 15 GB working room. 100 GB covers that with room for months of episodes.
- **Rendering uses Blender Eevee (decided Dec 12).** Kayden chose Eevee for its quality and will render overnight, plugged in with sleep off. Expect about 1.5 to 2 hours per 60 to 70 second episode. Three.js stays the fallback only if checkpoint 2's test shot is far slower than that.
- **Voice runs fine on the processor.** Kokoro and faster-whisper don't need a graphics card.

## Build order, risks and open questions

The build aims at one finished pilot (the leech collector) before any automation runs overnight. Checkpoints stop wherever Kayden is needed.

| # | Checkpoint | Who | What happens | Status |
| --- | --- | --- | --- | --- |
| 1 | Set up tools and accounts | Kayden | Blender, FFmpeg, Python 3.11, Pixabay account; claim @SurviveThisJob on YouTube and TikTok; upgrade to Max; link a Console organization for API credits, create a key with a spending cap, save it as `SHORTS_API_KEY` in `.env` | Tools, Pixabay and @SurviveThisJob handles done Dec 12; Max and API key to do |
| 2 | Test render | Claude | A 5-second foggy marsh shot in Eevee, 720×1280, 24 fps, rendered headless on the laptop; reports seconds per frame | Not started |
| 3 | District 3 tables | Claude, then Kayden | `episodes` with a status column, `assets`, `episode_files`; reuse `handoffs`. Kayden runs the SQL in Supabase | Not started |
| 4 | Job Scout | Claude | `brief.json` with a source for every fact, on API credits; tested on 3 jobs | Not started |
| 5 | Script Station + Tower gate 1 | Claude | Script template, the Shorts tab, approve or send back with a note | Not started |
| 6 | Approve the first scripts | Kayden | Read the first scripts on the Tower and approve or reject them | Not started |
| 7 | Voice Booth | Claude, then Kayden | Kokoro voice + faster-whisper word timings; Kayden picks the voice from samples | Not started |
| 8 | Asset Vault starter kit | Claude | The pilot's marsh, collector, leeches, doctor's office and jars, plus a shared fog, lighting and camera rig. Most expensive step | Not started |
| 9 | Storyboard Desk | Claude | `shots.json` from the script and word timings | Not started |
| 10 | Render Factory | Claude | `shots.json` to Blender clips, run on the laptop | Not started |
| 11 | Assembly Line | Claude, then Kayden | Captions, music, title card, `final.mp4`. Kayden downloads the Pixabay starter pack into `depot/audio/music/` and `depot/audio/sfx/`, with links in `depot/audio/sources.txt` | Not started |
| 12 | QA Inspector + Tower gate 2 | Claude | Automatic checks, then the final-cut approval | Not started |
| 13 | Pilot review | Kayden | Watch the leech collector episode and decide whether the look works | Not started |
| 14 | Posting Dock + overnight schedule | Claude, then Kayden | Task Scheduler renders 3 a day; packages wait on the Tower. Kayden keeps the laptop plugged in with sleep off | Not started |
| 15 | Scoreboard | Claude, then Kayden | Later: YouTube stats feed back into Job Scout. Kayden creates a Google Cloud project | Not started |

**After the pilot: long-form compilations (decided Dec 12).** A later checkpoint adds a Compilation Desk that stitches 8 to 12 finished episodes into an 8 to 10 minute video, such as "Worst Jobs in History, Ranked". It adds a new intro, short narrated links between episodes and a ranking, so it is a new video, not a re-upload. Long videos pay far more per view than Shorts and reuse clips that already exist. Recommended home: the same @SurviveThisJob channel, so subscribers and watch time stack; Kayden to confirm.

**Risks.**

- **The 3D looks cheap.** Checkpoint 13 decides this before scaling. A crunchy low-poly, foggy style hides a lot.
- **Usage burn while building assets.** The starter kit is the most expensive step. Reuse comes first: the same peasant model gets new clothes, not a rebuild.
- **The voice sounds robotic.** Kokoro can be swapped for a paid voice later without touching any other factory.
- **Wrong history.** Job Scout must save a source for every fact; QA fails any script line with no source behind it.
- **Platform rules.** Both platforms expect AI-made content to be labeled, and YouTube can refuse to pay channels whose videos look mass-produced. Every episode needs its own job, script and shots, never a template with only the name swapped.

**Open questions.**

- [ ] Decided Dec 12: storage solved, about 100 GB free on the laptop.
- [ ] Decided Dec 12: handle @SurviveThisJob on YouTube and TikTok.
- [ ] Decided Dec 12: 3 a day. Confirm after the first week's real usage numbers.
- [ ] Decided Dec 12: Job Scout and Script Station run on the Max plan's API credits.
