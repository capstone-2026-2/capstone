@echo off
setlocal
cd /d "%~dp0"
if not exist package.json (echo Extract these files directly into the existing capstone-main folder. & exit /b 1)
if not exist node_modules (echo Run pnpm.cmd install --frozen-lockfile first. & exit /b 1)
node scripts/init-team-test-env.mjs || exit /b 1
docker info --format "{{.ServerVersion}}" || (echo Start Docker Desktop and wait for its engine to be ready. & exit /b 1)
docker compose --env-file .env.team-test.local -f compose.team-test.yaml up -d --wait || exit /b 1
node -e "const s=require('net').createServer();s.on('error',()=>process.exit(1));s.listen(4400,'127.0.0.1',()=>s.close())" || (echo Port 4400 is occupied. Stop the old API first. & exit /b 1)
start "AI Workspace LOCAL TEST API" cmd /k node --env-file=.env.team-test.local --import tsx scripts/local-team-server.ts
node -e "(async()=>{for(let i=0;i<90;i++){try{if((await fetch('http://127.0.0.1:4400/readyz',{signal:AbortSignal.timeout(1000)})).ok)return}catch{}await new Promise(r=>setTimeout(r,1000))}process.exitCode=1})()" || (echo API not ready. Inspect the separate API window. & exit /b 1)
set "NEXT_PUBLIC_PREVIEW_MODE=false"
set "API_INTERNAL_URL=http://127.0.0.1:4400"
echo Local team test only. AI and microVM execution are disabled.
echo Open http://127.0.0.1:3100 after Ready.
call pnpm.cmd --filter @workspace/web dev --turbopack --hostname 127.0.0.1 --port 3100
