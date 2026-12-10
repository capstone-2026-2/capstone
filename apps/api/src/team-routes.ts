import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { AppError } from '@workspace/contracts/errors';
import type { Config } from '@workspace/contracts/config';
import type { Accounts, Actor } from './accounts.js';
import type { RuntimeManager } from './runtime-manager.js';
import { LoginThrottle, readCookie, sessionCookie } from './auth-crypto.js';
const email = z.email().max(254).transform(v => v.toLowerCase());
const password = z.string().min(12).max(128);
const id = z.uuid();
const token = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export function teamRoutes(server: FastifyInstance, accounts: Accounts, runtimes: RuntimeManager, config: Config, actors: WeakMap<FastifyRequest, Actor>) {
  const throttle = new LoginThrottle();
  const secure = new URL(config.APP_ORIGIN).protocol === 'https:';
  const actor = (request: FastifyRequest) => {
    const value = actors.get(request);
    if (!value) throw new AppError(401,'unauthorized','로그인이 필요합니다.');
    return value;
  };
  const admin = (request: FastifyRequest) => {
    const value = actor(request);
    if(value.role !== 'admin') throw new AppError(403,'admin_required','관리자 권한이 필요합니다.');
    return value;
  };
  function limit(request: FastifyRequest) {
    if (!throttle.allow(request.ip)) throw new AppError(429,'rate_limited','요청이 너무 많습니다. 1분 후 다시 시도하십시오.');
  }
  server.post('/api/auth/login', async (request,reply) => {
    limit(request);
    const input = z.object({email,password:z.string().min(1).max(128)}).parse(request.body);
    const value = await accounts.login(input.email,input.password);
    await accounts.logout(readCookie(request.headers.cookie));
    return reply.header('Set-Cookie',sessionCookie(value,secure)).send({ok:true});
  });
  server.post('/api/auth/accept', async (request,reply) => {
    limit(request);
    const input = z.object({token,name:z.string().trim().min(1).max(100),password}).parse(request.body);
    await accounts.accept(input.token,input.name,input.password);
    return reply.code(201).send({ok:true});
  });
  server.get('/api/auth/me', async request => actor(request));
  server.post('/api/auth/logout',async (request,reply) => {
    await accounts.logout(readCookie(request.headers.cookie));
    return reply.header('Set-Cookie',sessionCookie('',secure,0)).send({ok:true});
  });
  server.get('/api/admin/users',async request => {
    admin(request);
    return (await accounts.pool.query('SELECT id,email,name,role,disabled,created_at FROM app.users ORDER BY created_at')).rows;
  });
  server.post('/api/admin/invitations',async request => {
    const user = admin(request);
    const input = z.object({email}).parse(request.body);
    if((await accounts.pool.query('SELECT 1 FROM app.users WHERE email=$1',[input.email])).rowCount) throw new AppError(409,'account_exists','이미 등록된 이메일입니다.');
    return {token:await accounts.invite(user,input.email),expiresInHours:24};
  });
  server.post('/api/admin/users/:id/status',async request => {
    admin(request);
    const target = z.object({id}).parse(request.params);
    const input = z.object({disabled:z.boolean()}).parse(request.body);
    await accounts.disable(target.id,input.disabled);
    return {ok:true};
  });
  server.get('/api/admin/audit',async request => {
    admin(request);
    const input = z.object({before:z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional()}).parse(request.query);
    return (await accounts.pool.query(`SELECT a.id::text,a.actor_id,u.name,a.action,a.outcome,a.resource,a.created_at FROM app.audit_log a LEFT JOIN app.users u ON u.id=a.actor_id WHERE ($1::bigint IS NULL OR a.id<$1) ORDER BY a.id DESC LIMIT 100`,[input.before ?? null])).rows;
  });
  server.get('/api/admin/metrics',async request => {
    admin(request);
    return (await accounts.pool.query(`SELECT (SELECT count(*)::int FROM app.users WHERE NOT disabled) AS users,
      (SELECT count(*)::int FROM app.projects WHERE status='active') AS projects,
      (SELECT count(*)::int FROM app.sessions WHERE status='running') AS running,
      (SELECT count(*)::int FROM app.requests WHERE status='done') AS completed,
      (SELECT count(*)::int FROM app.requests WHERE status='failed') AS failed,
      (SELECT count(*)::int FROM app.tools WHERE status='interrupted') AS interrupted`)).rows[0];
  });
  server.get('/api/team/projects',async request => {
    const user = actor(request);
    return (await accounts.pool.query(`SELECT p.id,p.name,p.owner_id=$1 AS owned,p.status FROM app.projects p
      WHERE p.owner_id=$1 OR EXISTS (SELECT 1 FROM app.project_members m WHERE m.project_id=p.id AND m.user_id=$1) ORDER BY p.created_at`,[user.id])).rows;
  });
  server.get('/api/team/projects/:id/members',async request => {
    const user = actor(request); const {id:projectId} = z.object({id}).parse(request.params);
    const runtime = await runtimes.get(user.id);
    return runtime.library.exclusive(async () => {
      await runtime.library.database.ownedProject(projectId);
      return (await accounts.pool.query(`SELECT u.id,u.name,u.email FROM app.project_members m JOIN app.users u ON u.id=m.user_id WHERE m.project_id=$1 ORDER BY u.name`,[projectId])).rows;
    });
  });
  server.post('/api/team/projects/:id/members',async request => {
    const user = actor(request); const {id:projectId} = z.object({id}).parse(request.params);
    const input = z.object({email}).parse(request.body);
    const runtime = await runtimes.get(user.id);
    return runtime.library.exclusive(async () => {
      await runtime.library.database.ownedProject(projectId);
      const member = (await accounts.pool.query<{id:string}>("SELECT id FROM app.users WHERE email=$1 AND NOT disabled",[input.email])).rows[0];
      if(!member || member.id===user.id) throw new AppError(400,'invalid_member','등록된 다른 사용자의 이메일을 입력하십시오.');
      await accounts.pool.query('INSERT INTO app.project_members(project_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[projectId,member.id]);
      return {ok:true};
    });
  });
  server.delete('/api/team/projects/:id/members/:userId',async request => {
    const user = actor(request); const {id:projectId,userId} = z.object({id,userId:id}).parse(request.params);
    const runtime = await runtimes.get(user.id);
    return runtime.library.exclusive(async () => {
      await runtime.library.database.ownedProject(projectId);
      if((await accounts.pool.query('SELECT 1 FROM app.sessions WHERE project_id=$1 AND owner_id=$2 LIMIT 1',[projectId,userId])).rowCount) throw new AppError(409,'member_has_sessions','멤버가 해당 프로젝트의 작업을 삭제하거나 이동한 후 공유를 해제하십시오.');
      await accounts.pool.query('DELETE FROM app.project_members WHERE project_id=$1 AND user_id=$2',[projectId,userId]);
      return {ok:true};
    });
  });
}
