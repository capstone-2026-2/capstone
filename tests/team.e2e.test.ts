import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { client, testUrl } from '../scripts/client.js';

const adminEmail = process.env.TEST_ADMIN_EMAIL ?? '';
const adminPassword = process.env.TEST_ADMIN_PASSWORD ?? '';

type Project = { id: string; owned: boolean };
describe.skipIf(!testUrl)('team management end to end', () => {
  const guest = client();
  const admin = client();
  const member = client();
  const memberEmail = `e2e-${randomUUID()}@example.com`;
  const memberPassword = `e2e-${randomUUID()}`;
  let memberId = '';
  let project: Project | undefined;
  let memberSession: { id: string } | undefined;

  beforeAll(async () => {
    expect((await admin.login(adminEmail, adminPassword)).status).toBe(200);
  });
  afterAll(async () => {
    if (memberSession)
      await member.rpcRaw('sessions.delete', { sessionId: memberSession.id }, true);
    if (project) await admin.rpcRaw('projects.delete', { projectId: project.id }, true);
    if (memberId)
      await admin.rpcRaw('admin.setDisabled', { userId: memberId, disabled: true }, true);
  });

  it('denies anonymous and cross-site requests', async () => {
    expect((await guest.raw('/api/auth/me')).status).toBe(401);
    expect((await guest.rpcRaw('sessions.list')).status).toBe(401);
    const login = { email: adminEmail, password: adminPassword };
    expect((await guest.raw('/api/auth/login', 'POST', login, {})).status).toBe(403);
    expect(
      (await guest.raw('/api/auth/login', 'POST', login, { Origin: 'https://example.invalid' }))
        .status,
    ).toBe(403);
    expect((await guest.login(adminEmail, 'wrong-password')).status).toBe(401);
  });

  it('creates a member from a single-use invitation', async () => {
    expect(((await (await admin.raw('/api/auth/me')).json()) as { role: string }).role).toBe(
      'admin',
    );
    const { token } = await admin.rpc<{ token: string }>(
      'admin.invite',
      { email: memberEmail },
      true,
    );
    const accept = { token, name: 'e2e 멤버', password: memberPassword };
    expect((await guest.raw('/api/auth/accept', 'POST', accept)).status).toBe(201);
    expect((await guest.raw('/api/auth/accept', 'POST', accept)).status).toBe(400);
    expect((await admin.rpcRaw('admin.invite', { email: memberEmail }, true)).status).toBe(409);
    expect((await member.login(memberEmail.toUpperCase(), memberPassword)).status).toBe(200);
    const actor = (await (await member.raw('/api/auth/me')).json()) as { id: string; role: string };
    expect(actor.role).toBe('member');
    memberId = actor.id;
  });

  it('denies admin functions to a member', async () => {
    for (const path of ['admin.users', 'admin.audit', 'admin.metrics'])
      expect((await member.rpcRaw(path, path === 'admin.audit' ? {} : undefined)).status).toBe(403);
    expect((await member.rpcRaw('admin.invite', { email: 'x@example.com' }, true)).status).toBe(
      403,
    );
  });

  it('isolates projects and sessions between users', async () => {
    project = await admin.rpc<Project>('projects.create', { name: `e2e-${randomUUID()}` }, true);
    const session = await admin.rpc<{ id: string }>(
      'sessions.create',
      { projectId: project.id, title: 'e2e 관리자 작업' },
      true,
    );
    expect((await member.rpc<Project[]>('projects.list')).some((p) => p.id === project!.id)).toBe(
      false,
    );
    expect(
      (await member.rpc<{ id: string }[]>('sessions.list')).some((s) => s.id === session.id),
    ).toBe(false);
    expect((await member.rpcRaw('sessions.snapshot', { sessionId: session.id })).status).toBe(404);
    await admin.rpc('sessions.delete', { sessionId: session.id }, true);
  });

  it('shares a project read-only and blocks removal while the member has work in it', async () => {
    const projectId = project!.id;
    expect(
      (await admin.rpcRaw('projects.addMember', { projectId, email: adminEmail }, true)).status,
    ).toBe(400);
    await admin.rpc('projects.addMember', { projectId, email: memberEmail }, true);
    const shared = (await member.rpc<Project[]>('projects.list')).find((p) => p.id === projectId);
    expect(shared?.owned).toBe(false);
    expect((await member.rpcRaw('projects.members', { projectId })).status).toBe(403);
    expect(
      (await member.rpcRaw('projects.rename', { projectId, name: '변경 불가' }, true)).status,
    ).toBe(403);
    memberSession = await member.rpc<{ id: string }>(
      'sessions.create',
      { projectId, title: 'e2e 멤버 작업' },
      true,
    );
    const remove = { projectId, userId: memberId };
    expect((await admin.rpcRaw('projects.removeMember', remove, true)).status).toBe(409);
    await member.rpc('sessions.delete', { sessionId: memberSession.id }, true);
    memberSession = undefined;
    await admin.rpc('projects.removeMember', remove, true);
    expect((await member.rpc<Project[]>('projects.list')).some((p) => p.id === projectId)).toBe(
      false,
    );
  });

  it('ends access on logout and on account disable', async () => {
    await member.raw('/api/auth/logout', 'POST');
    expect((await member.raw('/api/auth/me')).status).toBe(401);
    expect((await member.login(memberEmail, memberPassword)).status).toBe(200);
    await admin.rpc('admin.setDisabled', { userId: memberId, disabled: true }, true);
    expect((await member.raw('/api/auth/me')).status).toBe(401);
    expect((await member.login(memberEmail, memberPassword)).status).toBe(401);
  });
});
