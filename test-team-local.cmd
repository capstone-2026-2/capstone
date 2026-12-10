@echo off
setlocal
cd /d "%~dp0"
node --env-file=.env.team-test.local scripts/integration.mjs
if errorlevel 1 exit /b 1
node --env-file=.env.team-test.local scripts/local-no-execution-check.mjs
