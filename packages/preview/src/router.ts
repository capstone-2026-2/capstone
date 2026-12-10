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
import { PreviewStore, fail, session } from './store.ts';
import {
  builtinSkill,
  fileList,
  getSkill,
  pathInWorkspace,
  project,
  saveLibrary,
  saveSkill,
  uploadMaxBytes,
} from './data.ts';
import type { Outputs } from './types.ts';
import type { PreviewRuntime } from './runtime.ts';
import { containerDiagnostics } from './diagnostics.ts';
import { PreviewContainer } from './container.ts';

const t = initTRPC.context<{ store: PreviewStore; runtime: PreviewRuntime }>().create({
  allowOutsideOfServer: true,
});
const p = t.procedure;
const sid = z.object({ sessionId: z.uuid() });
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
        : (await ctx.store.read()).settings.model || '프리뷰 · 모델 설정 필요',
    uploadMaxBytes,
  })),
  skills: t.router({
    list: p.query(async ({ ctx }) =>
      [builtinSkill(), ...Object.values((await ctx.store.read()).skills)].map(
        ({ files: _files, ...row }) => ({
          ...row,
          editable: row.authorId === ctx.store.actor.userId,
        }),
      ),
    ),
    get: p
      .input(z.object({ id: z.uuid() }))
      .query(async ({ ctx, input }) => getSkill(await ctx.store.read(), input.id)),
    create: p
      .input(skillBundle)
      .mutation(({ ctx, input }) =>
        ctx.store.change((state) => saveSkill(state, ctx.store.actor.userId, input)),
      ),
    update: p
      .input(skillBundle.extend({ id: z.uuid(), revision: z.number().int().positive() }))
      .mutation(({ ctx, input }) =>
        ctx.store.change((state) => saveSkill(state, ctx.store.actor.userId, input)),
      ),
    publish: p
      .input(z.object({ id: z.uuid(), revision: z.number().int().positive() }))
      .mutation(({ ctx, input }) =>
        ctx.store.change((state) => {
          const row = getSkill(state, input.id);
          if (
            row.visibility !== 'personal' ||
            row.authorId !== ctx.store.actor.userId ||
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
          if (row.authorId !== ctx.store.actor.userId || row.revision !== input.revision)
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
        .map((row) => row.summary)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }),
    create: p.input(createSessionInput).mutation(({ ctx, input }) =>
      ctx.store.change((state) => {
        project(state, input.projectId);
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
        const row = session(state, input.sessionId);
        if (
          row.summary.status !== 'idle' ||
          row.requests.some((r) => r.status === 'queued' || r.status === 'running')
        )
          fail('작업 실행과 복구를 마친 뒤 이동하십시오.', 'CONFLICT');
        project(state, input.projectId);
        row.summary.projectId = input.projectId;
        return row.summary;
      }),
    ),
    rename: p
      .input(sid.extend({ title: z.string().trim().min(1).max(100) }))
      .mutation(({ ctx, input }) =>
        ctx.store.change((state) => {
          const row = session(state, input.sessionId);
          row.summary.title = input.title;
          row.summary.updatedAt = new Date().toISOString();
          return row.summary;
        }),
      ),
    delete: p.input(sid).mutation(async ({ ctx, input }) => {
      await ctx.runtime.remove(input.sessionId);
      return { ok: true as const };
    }),
    snapshot: p.input(sid).query(async ({ ctx, input }) => {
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
        const previous = session(await ctx.store.read(), input.sessionId).messages.filter(
          (row) => Number(row.id.split(':')[0]) < input.before,
        );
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
    submit: p.input(sid.merge(submitInput)).mutation(({ ctx, input }) => ctx.runtime.submit(input)),
    stop: p.input(sid).mutation(async ({ ctx, input }) => {
      await ctx.runtime.stop(input.sessionId);
      return { ok: true as const };
    }),
    resume: p.input(sid.merge(resumeInput)).mutation(async ({ ctx, input }) => {
      await ctx.runtime.resume(input);
      return { ok: true as const };
    }),
    events: p
      .input(sid.extend({ after: z.string().default('0'), lastEventId: z.string().nullish() }))
      .subscription(async function* ({ ctx, input, signal }) {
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
    list: p.query(async ({ ctx }) =>
      Object.values((await ctx.store.read()).projects).map(({ id, name, status }) => ({
        id,
        name,
        status,
        owned: true,
      })),
    ),
    create: p
      .input(z.object({ name: z.string().trim().min(1).max(100) }))
      .mutation(({ ctx, input }) =>
        ctx.store.change((state) => {
          const id = crypto.randomUUID();
          return (state.projects[id] = { id, name: input.name, status: 'active', revision: '0' });
        }),
      ),
    rename: p
      .input(z.object({ projectId: z.uuid(), name: z.string().trim().min(1).max(100) }))
      .mutation(({ ctx, input }) =>
        ctx.store.change((state) => {
          project(state, input.projectId);
          return Object.assign(state.projects[input.projectId]!, { name: input.name });
        }),
      ),
    delete: p.input(z.object({ projectId: z.uuid() })).mutation(async ({ ctx, input }) => {
      await ctx.store.change((state) => {
        project(state, input.projectId);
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
      });
      return { ok: true as const };
    }),
  }),
  library: t.router({
    list: p.input(libraryScope).query(async ({ ctx, input }) => {
      const state = await ctx.store.read();
      project(state, input.projectId);
      return Object.values(state.library)
        .filter((row) => row.projectId === input.projectId)
        .map(({ data: _data, ...row }) => row);
    }),
    delete: p.input(z.object({ fileId: z.uuid() })).mutation(({ ctx, input }) =>
      ctx.store.change((state) => {
        if (!state.library[input.fileId]) fail('자료 파일을 찾을 수 없습니다.', 'NOT_FOUND');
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
          const row = session(state, input.sessionId);
          if (['running', 'provisioning', 'interrupted'].includes(row.summary.status))
            fail('작업 실행과 복구를 마친 뒤 결과물을 자료에 추가하십시오.', 'CONFLICT');
          const file =
            row.files.find((f) => f.path === pathInWorkspace(input.path)) ??
            fail('파일을 찾을 수 없습니다.', 'NOT_FOUND');
          saveLibrary(state, input.projectId, input.name, file.data, input.replace);
          return { ok: true as const };
        }),
      ),
  }),
  files: t.router({
    artifacts: p
      .input(sid)
      .query(async ({ ctx, input }) => session(await ctx.store.read(), input.sessionId).artifacts),
    list: p
      .input(sid.extend({ path: z.string().max(2048).default('.') }))
      .query(async ({ ctx, input }) =>
        fileList(session(await ctx.store.read(), input.sessionId).files, input.path),
      ),
  }),
});
