// Checkpoint 12: automatic schedule on Kayden's Windows PC, using Task Scheduler
// through PowerShell's built-in ScheduledTasks commands. No admin rights needed:
// the tasks run as Kayden, only while he's logged in, and catch up after a missed
// start (e.g. the PC was asleep at scan time). Free: nothing runs in the cloud.
import { win32 } from 'node:path';

const join = win32.join; // these paths are for Windows Task Scheduler

export const TASK_PATH = '\\SlopFactory\\';
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const DEFAULTS = { dailyAt: '17:00', weeklyDay: 'Sunday', weeklyAt: '17:30' };

export function tasks(repoDir, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  checkTime(o.dailyAt);
  checkTime(o.weeklyAt);
  const day = DAYS.find((d) => d.toLowerCase() === String(o.weeklyDay).toLowerCase());
  if (!day) throw new Error(`weekly day must be one of: ${DAYS.join(', ')}`);
  return [
    {
      key: 'daily',
      name: 'Daily Scan',
      description: 'Slop Factory idea factory: daily Roblox trend scan (npm run scan).',
      cmd: join(repoDir, 'scripts', 'windows', 'daily-scan.cmd'),
      trigger: `New-ScheduledTaskTrigger -Daily -At '${o.dailyAt}'`,
      when: `every day at ${o.dailyAt}`,
      log: join(repoDir, 'logs', 'daily-scan.log'),
    },
    {
      key: 'weekly',
      name: 'Weekly Briefs',
      description: 'Slop Factory idea factory: weekly game briefs via Claude Code (npm run briefs).',
      cmd: join(repoDir, 'scripts', 'windows', 'weekly-briefs.cmd'),
      trigger: `New-ScheduledTaskTrigger -Weekly -DaysOfWeek ${day} -At '${o.weeklyAt}'`,
      when: `every ${day} at ${o.weeklyAt}`,
      log: join(repoDir, 'logs', 'weekly-briefs.log'),
    },
  ];
}

export function checkTime(t) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t));
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) throw new Error(`"${t}" is not a time like 17:00`);
}

/** Quotes a value for PowerShell single-quoted strings. */
export const psq = (s) => `'${String(s).replace(/'/g, "''")}'`;

export function installScript(list) {
  return list.map((t) => [
    `$action = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument ${psq(`/c "${t.cmd}"`)}`,
    `$trigger = ${t.trigger}`,
    `$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 1) -MultipleInstances IgnoreNew`,
    `Register-ScheduledTask -TaskPath ${psq(TASK_PATH)} -TaskName ${psq(t.name)} -Description ${psq(t.description)} -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null`,
    `Write-Output ${psq(`Installed: ${t.name} (${t.when})`)}`,
  ].join('\n')).join('\n');
}

export function runScript(t) {
  return `Start-ScheduledTask -TaskPath ${psq(TASK_PATH)} -TaskName ${psq(t.name)}\nWrite-Output ${psq(`Started: ${t.name}. Watch ${t.log}`)}`;
}

export function statusScript() {
  return [
    `$tasks = Get-ScheduledTask -TaskPath ${psq(TASK_PATH)} -ErrorAction SilentlyContinue`,
    `if (-not $tasks) { Write-Output 'No Slop Factory tasks installed. Run: npm run schedule:install'; exit 0 }`,
    `foreach ($t in $tasks) { $i = $t | Get-ScheduledTaskInfo; Write-Output ("{0}: state {1}, last run {2}, last result {3}, next run {4}" -f $t.TaskName, $t.State, $i.LastRunTime, $i.LastTaskResult, $i.NextRunTime) }`,
  ].join('\n');
}

export function removeScript(list) {
  return list.map((t) =>
    `Unregister-ScheduledTask -TaskPath ${psq(TASK_PATH)} -TaskName ${psq(t.name)} -Confirm:$false -ErrorAction SilentlyContinue\nWrite-Output ${psq(`Removed: ${t.name}`)}`
  ).join('\n');
}

/** Crontab lines for Mac/Linux, in case the project ever moves off Windows. */
export function cronLines(repoDir, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const [dh, dm] = o.dailyAt.split(':').map(Number);
  const [wh, wm] = o.weeklyAt.split(':').map(Number);
  const dow = DAYS.findIndex((d) => d.toLowerCase() === String(o.weeklyDay).toLowerCase());
  const dir = repoDir.replace(/"/g, '\\"');
  return [
    `${dm} ${dh} * * * cd "${dir}" && mkdir -p logs && npm run scan >> logs/daily-scan.log 2>&1`,
    `${wm} ${wh} * * ${dow} cd "${dir}" && mkdir -p logs && npm run briefs >> logs/weekly-briefs.log 2>&1`,
  ];
}
