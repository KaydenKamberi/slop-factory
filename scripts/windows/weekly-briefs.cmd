@echo off
rem Slop Factory: weekly briefs, run by Windows Task Scheduler (npm run schedule:install).
setlocal
cd /d "%~dp0..\.."
if not exist logs mkdir logs
echo ==== %date% %time% weekly briefs ==== >> logs\weekly-briefs.log
call npm run briefs >> logs\weekly-briefs.log 2>&1
set CODE=%errorlevel%
echo ==== finished with exit code %CODE% ==== >> logs\weekly-briefs.log
exit /b %CODE%
