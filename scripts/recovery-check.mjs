import { adminClient } from './http-client.mjs';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { writeFile,readFile } from 'node:fs/promises';
const admin=await adminClient();const file='recovery-fixture.json';
const mode=process.argv[2];
if(mode==='start'){
  const p=await admin.createProject('recovery-fixture-'+randomUUID());const s=await admin.createSession(p.id,'Recovery canary');const id=randomUUID();
  const prompt='Use one shell tool call to run: mkdir -p /workspace/work/results; printf "once\\n" >> /workspace/work/results/recovery.txt; sleep 45. Do not repeat this command. Then mark recovery.txt as a final result.';
  const a=await admin.submit(s.id,prompt,id);const b=await admin.submit(s.id,prompt,id);assert.equal(a.id,b.id);
  await writeFile(file,JSON.stringify({projectId:p.id,sessionId:s.id,requestId:id},null,2));console.log('Same request ID returned same record. Observe the running tool, then restart API manually. See docs/VALIDATION.md.');
}else if(mode==='inspect'||mode==='cleanup'){
  const fixture=JSON.parse(await readFile(file,'utf8'));
  if(mode==='cleanup'){await admin.rpc('projects.delete',{projectId:fixture.projectId},true);console.log('Fixture removed.');}
  else{const s=await admin.rpc('sessions.snapshot',{sessionId:fixture.sessionId});const r=await admin.raw(`/api/sessions/${fixture.sessionId}/files/content?path=work%2Fresults%2Frecovery.txt`);const text=r.ok?await r.text():null;const report={sessionStatus:s.session.status,tools:s.tools.map(t=>({name:t.name,status:t.status})),canaryLines:text===null?null:text.trim().split(/\r?\n/).length};console.log(report);await writeFile('recovery-results.json',JSON.stringify(report,null,2));}
}else{console.error('Use start, inspect, or cleanup.');process.exitCode=1;}
