// Checkpoint 12: automatic schedule.
//   npm run schedule:install   [-- --daily-at=17:00 --weekly-day=Sunday --weekly-at=17:30]
//   npm run schedule:run -- daily | weekly    (trigger one now, to prove it works)
//   npm run schedule:status
//   npm run schedule:remove
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tasks, installScript, runScript, statusScript, removeScript, cronLines } from '../schedule/windows.js';

const repoDir = fileURLToPath(new URL('../../', import.meta.url)).replace(/[\\/]$/, '');
const [action, ...rest] = process.argv.slice(2);
const opt = (name) => rest.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const options = Object.fromEntries(
  [['dailyAt', opt('daily-at')], ['weeklyDay', opt('weekly-day')], ['weeklyAt', opt('weekly-at')]].filter(([, v]) => v)
);

function powershell(script) {
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], {
    encoding: 'utf8',
  });
  if (r.error) throw new Error(`Could not run PowerShell: ${r.error.message}`);
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.status !== 0) throw new Error(`PowerShell failed: ${(r.stderr || '').trim().slice(0, 800)}`);
}

try {
  const list = tasks(repoDir, options);
  if (process.platform !== 'win32') {
    console.log('Task Scheduler is Windows-only. On Mac/Linux, add these lines with `crontab -e` instead:\n');
    for (const line of cronLines(repoDir, options)) console.log(line);
    process.exit(0);
  }
  switch (action) {
    case 'install':
      powershell(installScript(list));
      console.log('\nThe PC needs to be on and you need to be logged in. A missed run starts as soon as it wakes.');
      console.log('Logs go to the logs/ folder. Check with: npm run schedule:status');
      break;
    case 'run': {
      const t = list.find((x) => x.key === rest[0]);
      if (!t) throw new Error('Say which one: npm run schedule:run -- daily   (or weekly)');
      powershell(runScript(t));
      break;
    }
    case 'status':
      powershell(statusScript());
      break;
    case 'remove':
      powershell(removeScript(list));
      break;
    default:
      throw new Error('Use: install, run, status or remove');
  }
} catch (err) {
  console.error(`❌ ${err.message}`);
  process.exit(1);
}
