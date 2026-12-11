// Checkpoint 8: the weekly brief run. Reads the week's notes, asks the writer
// (Claude Code, on Kayden's Pro plan) for briefs, checks them, and saves them as
// "pending" for the Tower, plus the "big games worth a look" weekly report.
import { spawn } from 'node:child_process';
import { buildWeeklyContext, buildWeeklyReport } from './context.js';
import { briefPrompt } from './prompt.js';
import { validateBriefs, extractJson } from './validate.js';

/**
 * deps:
 *   loadNotes()            -> daily_notes rows from the last 7 days
 *   countBuilt()           -> number of games built so far
 *   write(promptText)      -> the writer's raw reply (text)
 *   saveBriefs(week, rows) -> replaces this week's still-pending briefs with rows
 *   saveReport(row)        -> upsert weekly_reports by week_of
 */
export async function runWeeklyBriefs(deps, { now = new Date(), attempts = 2, minDays = 3, log = () => {} } = {}) {
  const notes = await deps.loadNotes();
  if (notes.length < minDays) {
    throw new Error(`Only ${notes.length} daily note(s) this week; need at least ${minDays}. Run \`npm run scan\` on more days first.`);
  }
  const context = buildWeeklyContext(notes, { now, builtCount: await deps.countBuilt() });
  log(`Week of ${context.week_of}: ${context.days_used} daily notes, ${context.rising_games.length} rising games.`);

  let errors = [];
  for (let attempt = 1; attempt <= attempts; attempt++) {
    log(`Asking the brief writer (attempt ${attempt} of ${attempts})...`);
    let draft;
    try {
      draft = extractJson(await deps.write(briefPrompt(context, errors)));
    } catch (err) {
      errors = [`Your reply was not valid JSON: ${err.message}`];
      continue;
    }
    const checked = validateBriefs(draft, context);
    if (checked.ok) {
      const report = buildWeeklyReport(context);
      await deps.saveBriefs(context.week_of, checked.briefs);
      await deps.saveReport(report);
      return { context, briefs: checked.briefs, report, attempts: attempt };
    }
    errors = checked.errors;
    log(`  ${errors.length} problem(s) found; sending them back.`);
  }
  const err = new Error(`The briefs still failed the checks after ${attempts} tries:\n- ${errors.join('\n- ')}`);
  err.errors = errors;
  throw err;
}

/**
 * Runs Claude Code headless: `claude -p --output-format json`, prompt on stdin.
 * ANTHROPIC_API_KEY is removed from its environment so it always uses the Pro login,
 * never paid API billing.
 */
export function claudeCodeWriter({ bin = process.env.SLOP_CLAUDE_BIN || 'claude', timeoutMs = 10 * 60 * 1000 } = {}) {
  return (prompt) =>
    new Promise((resolve, reject) => {
      const env = { ...process.env };
      delete env.ANTHROPIC_API_KEY;
      const child = spawn(bin, ['-p', '--output-format', 'json'], {
        env,
        shell: process.platform === 'win32', // claude is a .cmd on Windows
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      let out = '';
      let errText = '';
      const timer = setTimeout(() => {
        child.kill();
        reject(new Error('Claude Code took longer than 10 minutes.'));
      }, timeoutMs);
      child.stdout.on('data', (d) => (out += d));
      child.stderr.on('data', (d) => (errText += d));
      child.on('error', (e) => {
        clearTimeout(timer);
        reject(new Error(`Could not start Claude Code (${e.message}). Is it installed and signed in?`));
      });
      child.on('close', (code) => {
        clearTimeout(timer);
        if (code !== 0) return reject(new Error(`Claude Code exited with code ${code}: ${errText.trim().slice(0, 500)}`));
        try {
          const wrapper = JSON.parse(out);
          if (wrapper.is_error) return reject(new Error(`Claude Code reported an error: ${String(wrapper.result).slice(0, 500)}`));
          resolve(wrapper.result ?? out);
        } catch {
          resolve(out); // plain text output: let extractJson find the object
        }
      });
      child.stdin.end(prompt);
    });
}
