// Use an isolated test deployment. Creates then removes fixture projects/files; disables fixture member.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { client, adminClient } from './http-client.mjs';
const tests=[];let admin,member,project,privateProject,session,memberSession,memberId,memberEmail;
async function check(name,work) {
  try {await work();tests.push({name,pass:true});console.log('PASS',name);}catch(error){tests.push({name,pass:false,error:String(error)});console.error('FAIL',name,String(error));throw error;}
}
async function status(response,...codes){assert.ok(codes.includes(response.status),`Expected ${codes}, got ${response.status}`);}
try {
  const guest=client();
  await check('anonymous REST and tRPC denied',async()=>{await status(await guest.raw('/api/admin/users'),401);await status(await guest.rpcRaw('sessions.list'),401);});
  await check('cross-origin mutation denied',async()=>status(await guest.raw('/api/auth/login','POST',{email:'fixture@example.invalid',password:'invalid'},{Origin:'https://example.invalid'}),403));
  admin=await adminClient();
  await check('admin can log in',async()=>assert.equal((await admin.json('/api/auth/me')).role,'admin'));
  memberEmail=`fixture-${randomUUID()}@example.invalid`;const password=`Fixture-${randomUUID()}`;member=client();
  await check('single-use invitation and member account',async()=>{
    const invite=await admin.json('/api/admin/invitations','POST',{email:memberEmail});
    await status(await member.raw('/api/auth/accept','POST',{token:invite.token,name:'integration fixture',password}),201);
    await status(await guest.raw('/api/auth/accept','POST',{token:invite.token,name:'duplicate',password}),400);
    await member.login(memberEmail,password);const actor=await member.json('/api/auth/me');assert.equal(actor.role,'member');memberId=actor.id;
  });
  await check('member cannot access admin functions',async()=>{
    await status(await member.raw('/api/admin/users'),403);await status(await member.raw('/api/admin/audit'),403);await status(await member.raw('/api/admin/invitations','POST',{email:'blocked@example.invalid'}),403);
  });
  project=await admin.createProject(`fixture-shared-${randomUUID()}`);privateProject=await admin.createProject(`fixture-private-${randomUUID()}`);session=await admin.createSession(project.id);
  await check('private sessions and projects isolated',async()=>{
    assert.ok(!(await member.rpc('projects.list')).some(p=>p.id===project.id));assert.ok(!(await member.rpc('sessions.list')).some(s=>s.id===session.id));
    await status(await member.rpcRaw('sessions.snapshot',{sessionId:session.id}),404);
    await status(await member.rpcRaw('sessions.rename',{sessionId:session.id,title:'not permitted'},true),404);
    await status(await member.rpcRaw('sessions.create',{projectId:privateProject.id,title:'not permitted'},true),404);
    await status(await member.raw(`/api/sessions/${session.id}/files/content?path=work/test.txt`),404);
  });
  const content='fixture-only,not-sensitive\n';let file;
  await check('unshared file denied; owner can upload',async()=>{
    await status(await admin.upload(project.id,'fixture.csv',content),204);
    file=(await admin.rpc('library.list',{projectId:project.id}))[0];assert.ok(file?.id);
    await status(await member.raw(`/api/library/files/${file.id}/content`),404);
  });
  await check('shared project is readable but not writable',async()=>{
    await admin.json(`/api/team/projects/${project.id}/members`,'POST',{email:memberEmail});
    assert.equal((await member.rpc('projects.list')).find(p=>p.id===project.id)?.owned,false);
    assert.equal((await member.rpc('library.list',{projectId:project.id}))[0].id,file.id);
    assert.equal(await (await member.raw(`/api/library/files/${file.id}/content`)).text(),content);
    await status(await member.upload(project.id,'blocked.csv','fixture'),403);
    await status(await member.rpcRaw('library.delete',{fileId:file.id},true),403);
    await status(await member.rpcRaw('projects.delete',{projectId:project.id},true),403);
    await status(await member.raw(`/api/team/projects/${project.id}/members`),403);
    memberSession=await member.createSession(project.id);
    assert.ok(!(await admin.rpc('sessions.list')).some(s=>s.id===memberSession.id));
  });
  await check('revocation requires no attached member work; then denies reads',async()=>{
    await status(await admin.raw(`/api/team/projects/${project.id}/members/${memberId}`,'DELETE'),409);
    // Moving an idle empty session avoids invoking sandbox deletion until cleanup.
    await member.rpc('sessions.move',{sessionId:memberSession.id,projectId:null},true);
    await admin.json(`/api/team/projects/${project.id}/members/${memberId}`,'DELETE');
    await status(await member.raw(`/api/library/files/${file.id}/content`),404);
  });
  await check('audit record and operational metrics visible only to admin',async()=>{
    const audit=await admin.json('/api/admin/audit');assert.ok(audit.some(a=>a.action==='projects.create'&&a.outcome==='ok'));assert.ok(audit.some(a=>a.outcome==='denied'));assert.ok(Number.isInteger((await admin.json('/api/admin/metrics')).users));
  });
  await check('logout invalidates session; disabling revokes access',async()=>{
    await member.json('/api/auth/logout','POST');await status(await member.raw('/api/auth/me'),401);await member.login(memberEmail,password);
    if(memberSession){await member.rpc('sessions.delete',{sessionId:memberSession.id},true);memberSession=undefined;}
    await admin.json(`/api/admin/users/${memberId}/status`,'POST',{disabled:true});await status(await member.raw('/api/auth/me'),401);
  });
} catch {process.exitCode=1;}
finally {
  try {if(memberSession && member) await member.rpc('sessions.delete',{sessionId:memberSession.id},true);}catch(error){console.warn('member session cleanup:',String(error));}
  if(admin){for(const p of [project,privateProject]) if(p)try{await admin.rpc('projects.delete',{projectId:p.id},true);}catch(error){console.warn('project cleanup:',p.id,String(error));}if(memberId)try{await admin.json(`/api/admin/users/${memberId}/status`,'POST',{disabled:true});}catch(error){console.warn('account cleanup:',String(error));}}
  const result={runAt:new Date().toISOString(),passed:tests.filter(t=>t.pass).length,executed:tests.length,tests};await writeFile('integration-results.json',JSON.stringify(result,null,2));console.log(result);
}
