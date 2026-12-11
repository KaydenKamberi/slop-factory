@echo off
rem Slop Factory: daily scan, run by Windows Task Scheduler (npm run schedule:install).
setlocal
cd /d "%~dp0..\.."
if not exist logs mkdir logs
echo ==== %date% %time% daily scan ==== >> logs\daily-scan.log
call npm run scan >> logs\daily-scan.log 2>&1
set CODE=%errorlevel%
echo ==== finished with exit code %CODE% ==== >> logs\daily-scan.log
exit /b %CODE%
