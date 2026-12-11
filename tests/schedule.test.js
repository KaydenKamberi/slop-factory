// Checkpoint 12 (offline): checks the Task Scheduler commands that get generated.
// Task Scheduler itself only exists on Windows, so the real install is tested at home.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tasks, installScript, runScript, statusScript, removeScript, cronLines, psq, checkTime, TASK_PATH } from '../src/schedule/windows.js';

const REPO = "C:\\Users\\Kayden\\Kayden's Projects\\slop-factory";

test('two tasks with the default times', () => {
  const [daily, weekly] = tasks(REPO);
  assert.equal(daily.cmd, "C:\\Users\\Kayden\\Kayden's Projects\\slop-factory\\scripts\\windows\\daily-scan.cmd");
  assert.match(daily.trigger, /-Daily -At '17:00'/);
  assert.match(weekly.trigger, /-Weekly -DaysOfWeek Sunday -At '17:30'/);
  assert.match(weekly.log, /logs\\weekly-briefs\.log$/);
});

test('custom times and day; bad values are refused', () => {
  const [daily, weekly] = tasks(REPO, { dailyAt: '7:15', weeklyDay: 'saturday', weeklyAt: '09:00' });
  assert.match(daily.trigger, /'7:15'/);
  assert.match(weekly.trigger, /-DaysOfWeek Saturday -At '09:00'/);
  assert.throws(() => tasks(REPO, { dailyAt: '25:00' }), /not a time/);
  assert.throws(() => tasks(REPO, { weeklyDay: 'Funday' }), /weekly day/);
  assert.throws(() => checkTime('5pm'), /not a time/);
});

test('PowerShell quoting survives apostrophes in folder names', () => {
  assert.equal(psq("Kayden's"), "'Kayden''s'");
  const script = installScript(tasks(REPO));
  assert.match(script, /-Argument '\/c "C:\\Users\\Kayden\\Kayden''s Projects\\slop-factory\\scripts\\windows\\daily-scan\.cmd"'/);
  // every single quote in the script is balanced
  for (const line of script.split('\n')) {
    const stripped = line.replace(/''/g, '');
    assert.equal((stripped.match(/'/g) ?? []).length % 2, 0, line);
  }
});

test('install script: safe settings, no admin, own folder, replaces old copies', () => {
  const s = installScript(tasks(REPO));
  assert.match(s, /-StartWhenAvailable/, 'catches up after the PC was asleep');
  assert.match(s, /-AllowStartIfOnBatteries -DontStopIfGoingOnBatteries/);
  assert.match(s, /-ExecutionTimeLimit \(New-TimeSpan -Hours 1\)/);
  assert.match(s, /-MultipleInstances IgnoreNew/);
  assert.match(s, /-Force/);
  assert.equal((s.match(/Register-ScheduledTask -TaskPath '\\SlopFactory\\'/g) ?? []).length, 2);
  assert.doesNotMatch(s, /-RunLevel Highest|-User 'SYSTEM'/);
});

test('run, status and remove scripts', () => {
  const [daily] = tasks(REPO);
  assert.match(runScript(daily), /Start-ScheduledTask -TaskPath '\\SlopFactory\\' -TaskName 'Daily Scan'/);
  assert.match(statusScript(), /Get-ScheduledTaskInfo/);
  assert.match(removeScript(tasks(REPO)), /Unregister-ScheduledTask .*'Weekly Briefs' -Confirm:\$false/);
  assert.equal(TASK_PATH, '\\SlopFactory\\');
});

test('cron fallback for Mac/Linux', () => {
  const [d, w] = cronLines('/home/k/slop-factory');
  assert.equal(d, '0 17 * * * cd "/home/k/slop-factory" && mkdir -p logs && npm run scan >> logs/daily-scan.log 2>&1');
  assert.match(w, /^30 17 \* \* 0 /);
});

test('the .cmd wrappers go to the repo folder, log, and pass on the exit code', () => {
  for (const [file, cmd, log] of [['daily-scan.cmd', 'npm run scan', 'daily-scan.log'], ['weekly-briefs.cmd', 'npm run briefs', 'weekly-briefs.log']]) {
    const text = readFileSync(new URL(`../scripts/windows/${file}`, import.meta.url), 'utf8');
    assert.match(text, /\r\n/, `${file} uses Windows line endings`);
    assert.match(text, /cd \/d "%~dp0\.\.\\\.\."/);
    assert.ok(text.includes(`call ${cmd} >> logs\\${log} 2>&1`));
    assert.match(text, /exit \/b %CODE%/);
  }
});
