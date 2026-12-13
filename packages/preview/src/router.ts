import { initTRPC, tracked } from '@trpc/server';
import { z } from 'zod';
import {
  createSessionInput,
  submitInput,
  resumeInput,
  eventCursor,
  libraryScope,
  libraryFilename,
} from '@workspace/contracts';
import { skillBundle } from '@workspace/contracts/skills';
import { PreviewStore, audit, currentUser, fail, session } from './store.ts';
import {
  builtinSkill,
  fileList,
  getSkill,
  ownedProject,
  ownedSession,
  pathInWorkspace,
  saveLibrary,
  usableProject,
  saveSkill,
  uploadMaxBytes,
} from './data.ts';
import type { Outputs } from './types.ts';
import type { PreviewRuntime } from './runtime.ts';
import { containerDiagnostics } from './diagnostics.ts';
import { PreviewContainer } from './container.ts';
import { inviteDigest, inviteToken } from './auth.ts';

const t = initTRPC.context<{ store: PreviewStore; runtime: PreviewRuntime }>().create({
  allowOutsideOfServer: true,
});
const auditResource = z.object({
  sessionId: z.uuid().optional(),
  projectId: z.uuid().nullish(),
  fileId: z.uuid().optional(),
  userId: z.uuid().optional(),
});
const p = t.procedure.use(async ({ ctx, next, path, type, getRawInput }) => {
  const user = currentUser(await ctx.store.read());
  const result = await next({ ctx: { user } });
  if (type === 'mutation' || !result.ok) {
    const input = auditResource.safeParse(await getRawInput().catch(() => undefined));
    const resource = input.success
      ? (input.data.sessionId ?? input.data.projectId ?? input.data.fileId ?? input.data.userId)
      : undefined;
    const outcome = result.ok
      ? 'ok'
      : result.error.code === 'INTERNAL_SERVER_ERROR'
        ? 'error'
        : 'denied';
    await ctx.store
      .change((state) => audit(state, user.id, path, outcome, resource))
      .catch(() => undefined);
  }
  return result;
});
const admin = p.use(({ ctx, next }) => {
  if (ctx.user.role !== 'admin') fail('관리자만 사용할 수 있습니다.', 'FORBIDDEN');
  return next();
});
const sid = z.object({ sessionId: z.uuid() });
const email = z
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());
export const previewRouter = t.router({
  diagnostics: t.router({
    containers: p.query(async ({ ctx }) => ({
      runtime: (await ctx.store.read()).settings.sandbox ?? 'almostnode',
      containers: containerDiagnostics(),
    })),
    probe: p.mutation(async ({ ctx }) => {
      const settings = (await ctx.store.read()).settings;
      const vm = new PreviewContainer(
        [],
        settings.allowedOrigins,
        new AbortController().signal,
        'diagnostic',
        settings.sandbox,
      );
      try {
        const { output, isError } = await vm.execute('bash', {
          command: 'printf "workspace-runtime-ok\\n"',
        });
        return { output, isError };
      } finally {
        vm.dispose();
      }
    }),
  }),
  configuration: p.query(async ({ ctx }) => ({
    model:
      (await ctx.store.read()).settings.provider === 'terminal'
        ? '프리뷰 · 터미널'
        : (await ctx.store.read()).settings.provider === 'demo'
          ? '프리뷰 · 예시 모델'
          : (await ctx.store.read()).settings.model || '프리뷰 · 모델 설정 필요',
    uploadMaxBytes,
  })),
  skills: t.router({
    list: p.query(async ({ ctx }) =>
      [
        builtinSkill(),
        ...Object.values((await ctx.store.read()).skills).filter(
          (row) => row.visibility !== 'personal' || row.authorId === ctx.user.id,
        ),
      ].map(({ files: _files, ...row }) => ({
        ...row,
        editable: row.authorId === ctx.user.id,
      })),
    ),
    get: p
      .input(z.object({ id: z.uuid() }))
      .query(async ({ ctx, input }) => getSkill(await ctx.store.read(), input.id)),
    create: p
      .input(skillBundle)
      .mutation(({ ctx, input }) =>
        ctx.store.change((state) => saveSkill(state, ctx.user.id, input)),
      ),
    update: p
      .input(skillBundle.extend({ id: z.uuid(), revision: z.number().int().positive() }))
      .mutation(({ ctx, input }) =>
        ctx.store.change((state) => saveSkill(state, ctx.user.id, input)),
      ),
    publish: p
      .input(z.object({ id: z.uuid(), revision: z.number().int().positive() }))
      .mutation(({ ctx, input }) =>
        ctx.store.change((state) => {
          const row = getSkill(state, input.id);
          if (
            row.visibility !== 'personal' ||
            row.authorId !== ctx.user.id ||
            row.revision !== input.revision
          )
            fail('개인 스킬의 권한과 버전을 확인하십시오.', 'CONFLICT');
          if (
            Object.values(state.skills).some(
              (skill) => skill.visibility === 'workspace' && skill.name === row.name,
            )
          )
            fail('같은 이름의 공용 스킬이 있습니다.', 'CONFLICT');
          const id = crypto.randomUUID();
          state.skills[id] = {
            ...row,
            id,
            visibility: 'workspace',
            revision: 1,
            sourceSkillId: row.id,
            updatedAt: new Date().toISOString(),
          };
          return { id };
        }),
      ),
    delete: p
      .input(z.object({ id: z.uuid(), revision: z.number().int().positive() }))
      .mutation(({ ctx, input }) =>
        ctx.store.change((state) => {
          const row = getSkill(state, input.id);
          if (row.authorId !== ctx.user.id || row.revision !== input.revision)
            fail('스킬의 권한이나 버전이 다릅니다.', 'CONFLICT');
          delete state.skills[input.id];
          return { ok: true as const };
        }),
      ),
  }),
  sessions: t.router({
    list: p.query(async ({ ctx }) => {
      await ctx.runtime.recover();
      return Object.values((await ctx.store.read()).sessions)
        .filter((row) => row.ownerId === ctx.user.id)
        .map((row) => row.summary)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }),
    create: p.input(createSessionInput).mutation(({ ctx, input }) =>
      ctx.store.change((state) => {
        usableProject(state, input.projectId, ctx.user.id);
        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        const summary: Outputs['sessions']['create'] = {
          id,
          title: input.title,
          projectId: input.projectId,
          status: 'idle',
          sandboxName: `preview-${id}`,
          createdAt: now,
          updatedAt: now,
        };
        state.sessions[id] = {
          ownerId: ctx.user.id,
          summary,
          messages: [],
          requests: [],
          wire: [],
          tools: [],
          files: [],
          artifacts: [],
          events: [],
          sequence: 0,
        };
        return summary;
      }),
    ),
    move: p.input(sid.merge(libraryScope)).mutation(({ ctx, input }) =>
      ctx.store.change((state) => {
        const row = ownedSession(state, input.sessionId, ctx.user.id);
        if (
          row.summary.status !== 'idle' ||
          row.requests.some((r) => r.status === 'queued' || r.status === 'running')
        )
          fail('작업 실행과 복구를 마친 뒤 이동하십시오.', 'CONFLICT');
        usableProject(state, input.projectId, ctx.user.id);
        row.summary.projectId = input.projectId;
        return row.summary;
      }),
    ),
    rename: p
      .input(sid.extend({ title: z.string().trim().min(1).max(100) }))
      .mutation(({ ctx, input }) =>
        ctx.store.change((state) => {
          const row = ownedSession(state, input.sessionId, ctx.user.id);
          row.summary.title = input.title;
          row.summary.updatedAt = new Date().toISOString();
          return row.summary;
        }),
      ),
    delete: p.input(sid).mutation(async ({ ctx, input }) => {
      ownedSession(await ctx.store.read(), input.sessionId, ctx.user.id);
      await ctx.runtime.remove(input.sessionId);
      return { ok: true as const };
    }),
    snapshot: p.input(sid).query(async ({ ctx, input }) => {
      ownedSession(await ctx.store.read(), input.sessionId, ctx.user.id);
      await ctx.runtime.recover(input.sessionId);
      const row = session(await ctx.store.read(), input.sessionId);
      const messages = row.messages.slice(-200);
      return {
        session: row.summary,
        messages,
        queue: row.requests
          .filter((r) => ['queued', 'running'].includes(r.status))
          .map(({ id, text, status, createdAt }) => ({ id, text, status, createdAt })),
        tools: row.tools,
        cursor: String(row.sequence),
        before: row.messages.length > 200 ? Number(messages[0]?.id.split(':')[0]) : undefined,
      };
    }),
    history: p
      .input(sid.extend({ before: z.number().int().min(2).max(Number.MAX_SAFE_INTEGER) }))
      .query(async ({ ctx, input }) => {
        const previous = ownedSession(
          await ctx.store.read(),
          input.sessionId,
          ctx.user.id,
        ).messages.filter((row) => Number(row.id.split(':')[0]) < input.before);
        const messages = previous.slice(-200);
        return {
          messages,
          before:
            previous.length > 200
              ? (Number(messages[0]?.id.split(':')[0]) as NonNullable<
                  Outputs['sessions']['history']['before']
                >)
              : undefined,
        };
      }),
    submit: p.input(sid.merge(submitInput)).mutation(async ({ ctx, input }) => {
      ownedSession(await ctx.store.read(), input.sessionId, ctx.user.id);
      return ctx.runtime.submit(input);
    }),
    stop: p.input(sid).mutation(async ({ ctx, input }) => {
      ownedSession(await ctx.store.read(), input.sessionId, ctx.user.id);
      await ctx.runtime.stop(input.sessionId);
      return { ok: true as const };
    }),
    resume: p.input(sid.merge(resumeInput)).mutation(async ({ ctx, input }) => {
      ownedSession(await ctx.store.read(), input.sessionId, ctx.user.id);
      await ctx.runtime.resume(input);
      return { ok: true as const };
    }),
    events: p
      .input(sid.extend({ after: z.string().default('0'), lastEventId: z.string().nullish() }))
      .subscription(async function* ({ ctx, input, signal }) {
        ownedSession(await ctx.store.read(), input.sessionId, ctx.user.id);
        let cursor = BigInt(eventCursor(input.lastEventId ?? input.after));
        while (!signal?.aborted) {
          const row = (await ctx.store.read()).sessions[input.sessionId];
          if (!row) return;
          for (const event of row.events)
            if (BigInt(event.id) > cursor) {
              cursor = BigInt(event.id);
              yield tracked(event.id, event);
            }
          await new Promise<void>((resolve) => {
            const done = () => {
              clearTimeout(timer);
              signal?.removeEventListener('abort', done);
              resolve();
            };
            const timer = setTimeout(done, 250);
            signal?.addEventListener('abort', done, { once: true });
            if (signal?.aborted) done();
          });
        }
      }),
  }),
  projects: t.router({
    list: p.query(async ({ ctx }) => {
      const state = await ctx.store.read();
      return Object.values(state.projects)
        .filter(
          (row) =>
            row.ownerId === ctx.user.id || (state.team.members[row.id] ?? []).includes(ctx.user.id),
        )
        .map(({ id, name, status, ownerId }) => ({
          id,
          name,
          status,
          owned: ownerId === ctx.user.id,
        }));
    }),
    create: p
      .input(z.object({ name: z.string().trim().min(1).max(100) }))
      .mutation(({ ctx, input }) =>
        ctx.store.change((state) => {
          const id = crypto.randomUUID();
          state.projects[id] = {
            id,
            name: input.name,
            status: 'active',
            revision: '0',
            ownerId: ctx.user.id,
          };
          return { id, name: input.name, status: 'active' as const, revision: '0' };
        }),
      ),
    rename: p
      .input(z.object({ projectId: z.uuid(), name: z.string().trim().min(1).max(100) }))
      .mutation(({ ctx, input }) =>
        ctx.store.change((state) => {
          ownedProject(state, input.projectId, ctx.user.id);
          const { id, name, status, revision } = Object.assign(state.projects[input.projectId]!, {
            name: input.name,
          });
          return { id, name, status, revision };
        }),
      ),
    delete: p.input(z.object({ projectId: z.uuid() })).mutation(async ({ ctx, input }) => {
      await ctx.store.change((state) => {
        ownedProject(state, input.projectId, ctx.user.id);
        state.projects[input.projectId]!.status = 'deleting';
      });
      const ids = Object.values((await ctx.store.read()).sessions)
        .filter((row) => row.summary.projectId === input.projectId)
        .map((row) => row.summary.id);
      for (const id of ids) await ctx.runtime.remove(id);
      await ctx.store.change((state) => {
        for (const file of Object.values(state.library))
          if (file.projectId === input.projectId) delete state.library[file.id];
        delete state.projects[input.projectId];
        delete state.team.members[input.projectId];
      });
      return { ok: true as const };
    }),
    members: p
      .input(z.object({ projectId: z.uuid() }))
      .query(async ({ ctx, input }): Promise<Outputs['projects']['members']> => {
        const state = await ctx.store.read();
        ownedProject(state, input.projectId, ctx.user.id);
        return (state.team.members[input.projectId] ?? [])
          .map((id) => state.team.users[id]!)
          .map(({ id, name, email }) => ({ id, name, email }))
          .sort((a, b) => a.name.localeCompare(b.name));
      }),
    addMember: p.input(z.object({ projectId: z.uuid(), email })).mutation(({ ctx, input }) =>
      ctx.store.change((state) => {
        ownedProject(state, input.projectId, ctx.user.id);
        const member = Object.values(state.team.users).find(
          (row) => row.email === input.email && !row.disabled,
        );
        if (!member || member.id === ctx.user.id)
          fail('등록된 다른 사용자의 이메일을 입력하십시오.');
        const members = (state.team.members[input.projectId] ??= []);
        if (!members.includes(member.id)) members.push(member.id);
        return { ok: true as const };
      }),
    ),
    removeMember: p
      .input(z.object({ projectId: z.uuid(), userId: z.uuid() }))
      .mutation(({ ctx, input }) =>
        ctx.store.change((state) => {
          ownedProject(state, input.projectId, ctx.user.id);
          if (
            Object.values(state.sessions).some(
              (row) => row.summary.projectId === input.projectId && row.ownerId === input.userId,
            )
          )
            fail(
              '멤버가 해당 프로젝트의 작업을 삭제하거나 이동한 후 공유를 해제하십시오.',
              'CONFLICT',
            );
          state.team.members[input.projectId] = (state.team.members[input.projectId] ?? []).filter(
            (id) => id !== input.userId,
          );
          return { ok: true as const };
        }),
      ),
  }),
  admin: t.router({
    users: admin.query(async ({ ctx }) =>
      Object.values((await ctx.store.read()).team.users)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map(({ id, email, name, role, disabled, createdAt }) => ({
          id,
          email,
          name,
          role,
          disabled,
          createdAt: new Date(createdAt),
        })),
    ),
    invite: admin.input(z.object({ email })).mutation(async ({ ctx, input }) => {
      const token = inviteToken();
      const digest = await inviteDigest(token);
      await ctx.store.change((state) => {
        if (Object.values(state.team.users).some((row) => row.email === input.email))
          fail('이미 등록된 이메일입니다.', 'CONFLICT');
        state.team.invitations[digest] = {
          email: input.email,
          expiresAt: Date.now() + 24 * 60 * 60 * 1000,
          used: false,
        };
      });
      return { token, expiresInHours: 24 };
    }),
    setDisabled: admin
      .input(z.object({ userId: z.uuid(), disabled: z.boolean() }))
      .mutation(async ({ ctx, input }) => {
        await ctx.store.change((state) => {
          const row = state.team.users[input.userId];
          if (!row || row.role !== 'member') fail('일반 사용자만 상태를 변경할 수 있습니다.');
          row.disabled = input.disabled;
        });
        if (input.disabled) await ctx.runtime.stopUser(input.userId);
        return { ok: true as const };
      }),
    audit: admin
      .input(
        z.object({
          before: z
            .string()
            .regex(/^[1-9][0-9]{0,18}$/)
            .optional(),
        }),
      )
      .query(async ({ ctx, input }) => {
        const state = await ctx.store.read();
        return state.team.audit
          .filter((row) => !input.before || Number(row.id) < Number(input.before))
          .slice(-100)
          .reverse()
          .map((row) => ({
            id: row.id,
            name: row.actorId ? (state.team.users[row.actorId]?.name ?? null) : null,
            action: row.action,
            outcome: row.outcome,
            resource: row.resource,
            createdAt: new Date(row.createdAt),
          }));
      }),
    metrics: admin.query(async ({ ctx }) => {
      const state = await ctx.store.read();
      const sessions = Object.values(state.sessions);
      return {
        users: Object.values(state.team.users).filter((row) => !row.disabled).length,
        projects: Object.values(state.projects).filter((row) => row.status === 'active').length,
        running: sessions.filter((row) => row.summary.status === 'running').length,
        completed: sessions.flatMap((row) => row.requests).filter((r) => r.status === 'completed')
          .length,
        failed: sessions.flatMap((row) => row.requests).filter((r) => r.status === 'failed').length,
        interrupted: sessions.flatMap((row) => row.tools).filter((t) => t.status === 'interrupted')
          .length,
      };
    }),
  }),
  library: t.router({
    list: p.input(libraryScope).query(async ({ ctx, input }) => {
      const state = await ctx.store.read();
      usableProject(state, input.projectId, ctx.user.id);
      return Object.values(state.library)
        .filter(
          (row) =>
            row.projectId === input.projectId && (row.projectId || row.ownerId === ctx.user.id),
        )
        .map(({ data: _data, ownerId: _ownerId, ...row }) => row);
    }),
    delete: p.input(z.object({ fileId: z.uuid() })).mutation(({ ctx, input }) =>
      ctx.store.change((state) => {
        const file =
          state.library[input.fileId] ?? fail('자료 파일을 찾을 수 없습니다.', 'NOT_FOUND');
        if (file.projectId) ownedProject(state, file.projectId, ctx.user.id);
        else if (file.ownerId !== ctx.user.id) fail('자료 파일을 찾을 수 없습니다.', 'NOT_FOUND');
        delete state.library[input.fileId];
        return { ok: true as const };
      }),
    ),
    addResult: p
      .input(
        sid.merge(libraryScope).extend({
          path: z.string().min(1).max(2048),
          name: libraryFilename,
          replace: z.boolean().default(false),
        }),
      )
      .mutation(({ ctx, input }) =>
        ctx.store.change((state) => {
          const row = ownedSession(state, input.sessionId, ctx.user.id);
          if (['running', 'provisioning', 'interrupted'].includes(row.summary.status))
            fail('작업 실행과 복구를 마친 뒤 결과물을 자료에 추가하십시오.', 'CONFLICT');
          const file =
            row.files.find((f) => f.path === pathInWorkspace(input.path)) ??
            fail('파일을 찾을 수 없습니다.', 'NOT_FOUND');
          saveLibrary(state, ctx.user.id, input.projectId, input.name, file.data, input.replace);
          return { ok: true as const };
        }),
      ),
  }),
  files: t.router({
    artifacts: p
      .input(sid)
      .query(
        async ({ ctx, input }) =>
          ownedSession(await ctx.store.read(), input.sessionId, ctx.user.id).artifacts,
      ),
    list: p
      .input(sid.extend({ path: z.string().max(2048).default('.') }))
      .query(async ({ ctx, input }) =>
        fileList(
          ownedSession(await ctx.store.read(), input.sessionId, ctx.user.id).files,
          input.path,
        ),
      ),
  }),
});
