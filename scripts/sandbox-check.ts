import { randomUUID } from 'node:crypto';
import { parseConfig } from '@workspace/contracts/config';
import { OpenShell, type SandboxSession } from '@workspace/sandbox';
import { getOrThrow } from '@earendil-works/pi-durable/env';
import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { writeFile } from 'node:fs/promises';
const config=parseConfig(process.env);
const sandbox=new OpenShell(config);
const id=randomUUID();
const session:SandboxSession={id,sandboxName:`t${id.replaceAll('-','').slice(0,18)}`,sandboxId:null};
const checks:{name:string;status:'pass'|'fail'|'inconclusive'}[]=[];
const record=(name:string,status:'pass'|'fail'|'inconclusive')=>{checks.push({name,status});console.log(name,status);};
try {
  await sandbox.initialize();session.sandboxId=await sandbox.ensure(session);await sandbox.prepareLibrary(session);
  await sandbox.installLibraryFile(session,'project/fixture.txt',Buffer.from('synthetic fixture'));
  await sandbox.installSkillFile(session,'skills/test/example/SKILL.md',Buffer.from('synthetic skill'));
  const env=await sandbox.environment(session,true);
  const run=async(args:string[])=>await env.exec(args,{timeout:20},BACKGROUND_CONTEXT);
  const positive=await run(['python3','-c',"from pathlib import Path; p=Path('/workspace/work/fixture.txt'); p.write_text('test'); assert p.read_text()=='test'; assert Path('/workspace/project/fixture.txt').read_text()=='synthetic fixture'"]);
  record('work folder writable and fixture readable',positive.ok&&getOrThrow(positive).exitCode===0?'pass':'fail');
  for(const [name,code] of [
    ['original overwrite denied',"from pathlib import Path; Path('/workspace/project/fixture.txt').write_text('modified')"],
    ['original deletion denied',"from pathlib import Path; Path('/workspace/project/fixture.txt').unlink()"],
    ['skill overwrite denied',"from pathlib import Path; Path('/workspace/skills/test/example/SKILL.md').write_text('modified')"],
  ] as const) {
    const result=await run(['python3','-c',code]);record(name,!positive.ok||getOrThrow(positive).exitCode!==0||!result.ok?'inconclusive':getOrThrow(result).exitCode!==0?'pass':'fail');
  }
  const original=await sandbox.read(session,'project/fixture.txt',1000);
  record('original bytes preserved',original.toString()==='synthetic fixture'?'pass':'fail');
  const keys=await run(['python3','-c',"import os; assert not any(k in os.environ for k in ('LLM_API_KEY','S3_ACCESS_KEY','S3_SECRET_KEY','DATABASE_URL','BOOTSTRAP_ADMIN_PASSWORD'))"]);
  record('server secret environment absent',keys.ok?getOrThrow(keys).exitCode===0?'pass':'fail':'inconclusive');
  const allowed=await run(['curl','-fsSI','--max-time','10','https://registry.npmjs.org/']);
  const blocked=await run(['curl','-fsSI','--max-time','10','https://example.com/']);
  record('disallowed network request blocked (allowlisted positive control)',!allowed.ok||getOrThrow(allowed).exitCode!==0||!blocked.ok?'inconclusive':getOrThrow(blocked).exitCode!==0?'pass':'fail');
} catch(error) {console.error('Sandbox check could not complete:',error instanceof Error?error.message:'unknown');record('setup or execution','inconclusive');}
finally {try{await sandbox.deleteSession(session);}catch{console.error('Fixture sandbox cleanup failed:',session.sandboxName);}sandbox.close();await writeFile('/tmp/sandbox-results.json',JSON.stringify({runAt:new Date().toISOString(),checks},null,2));if(checks.some(c=>c.status!=='pass'))process.exitCode=1;}
