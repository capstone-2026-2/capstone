import { initTRPC, TRPCError, tracked } from '@trpc/server';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';
import {
  createSessionInput,
  submitInput,
  resumeInput,
  eventCursor,
  type QueueItem,
  libraryScope,
  libraryFilename,
} from '@workspace/contracts';
import { AppError } from '@workspace/contracts/errors';
import type { AgentRuntime } from '@workspace/runtime';
import type { Config } from '@workspace/contracts/config';
import { skillBundle } from '@workspace/contracts/skills';
import type { SkillRepository } from '@workspace/persistence/skills';
import type { Actor, AuditOutcome } from '@workspace/persistence/accounts';
import type { Accounts } from './accounts.js';
import type { RuntimeManager } from './runtime-manager.js';

export interface ApiContext {
  runtime: AgentRuntime;
  config: Config;
  skills?: SkillRepository;
  actor: Actor;
  accounts: Accounts;
  runtimes: RuntimeManager;
  audit: (action: string, outcome: AuditOutcome, resource?: string) => Promise<void>;
  authorized: () => Promise<boolean>;
}
const t = initTRPC.context<ApiContext>().create();
const errorCodes: Record<number, ConstructorParameters<typeof TRPCError>[0]['code']> = {
  401: 'UNAUTHORIZED',
  400: 'BAD_REQUEST',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  503: 'SERVICE_UNAVAILABLE',
};
const auditResource = z.object({
  sessionId: z.uuid().optional(),
  projectId: z.uuid().nullish(),
  fileId: z.uuid().optional(),
  userId: z.uuid().optional(),
});
function auditOutcome(error: TRPCError): AuditOutcome {
  if (error.cause instanceof AppError) return error.cause.status >= 500 ? 'error' : 'denied';
  return error.code === 'INTERNAL_SERVER_ERROR' ? 'error' : 'denied';
}
const procedure = t.procedure.use(async ({ next, ctx, path, type, getRawInput }) => {
  const result = await next();
  if (type === 'mutation' || !result.ok) {
    const input = auditResource.safeParse(await getRawInput());
    const resource = input.success
      ? (input.data.sessionId ?? input.data.projectId ?? input.data.fileId ?? input.data.userId)
      : undefined;
    await ctx.audit(path, result.ok ? 'ok' : auditOutcome(result.error), resource ?? undefined);
  }
  if (!result.ok && result.error.cause instanceof AppError) {
    const cause = result.error.cause;
    const code = errorCodes[cause.status] ?? 'INTERNAL_SERVER_ERROR';
    throw new TRPCError({ code, message: cause.message, cause });
  }
  if (!result.ok && result.error.code === 'INTERNAL_SERVER_ERROR')
    throw new TRPCError({
      code: 'INTERNAL_SERVER_ERROR',
      message: '서버 작업에 실패했습니다. 서버 로그와 연결 설정을 확인하십시오.',
      cause: result.error,
    });
  return result;
});
const adminProcedure = procedure.use(({ ctx, next }) => {
  if (ctx.actor.role !== 'admin')
    throw new AppError(403, 'admin_required', '관리자 권한이 필요합니다.');
  return next();
});
const email = z
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());
const sessionInput = z.object({ sessionId: z.uuid() });
const ownedProcedure = procedure.input(sessionInput).use(async ({ ctx, input, next, type }) => {
  if (type === 'subscription') {
    const session = await ctx.runtime.repository.owned(input.sessionId);
    return next({ ctx: { ...ctx, session } });
  }
  return ctx.runtime.sessionOperation(input.sessionId, (session) =>
    next({ ctx: { ...ctx, session } }),
  );
});

export const appRouter = t.router({
  diagnostics: t.router({
    containers: procedure.query(async ({ ctx }) => ({
      runtime: 'openshell' as 'openshell' | 'wasm' | 'almostnode',
      containers: await Promise.all(
        (await ctx.runtime.repository.all())
          .filter((row) => row.sandboxId)
          .map(async (row) => {
            let phase = 'unknown';
            let error: string | null = null;
            try {
              const sandbox = await ctx.runtime.sandbox.inspect(row.sandboxName);
              phase = String(sandbox.status?.phase ?? sandbox.phase ?? 'unknown');
            } catch {
              error = '샌드박스 상태를 조회하지 못했습니다. Gateway와 서버 로그를 확인하십시오.';
            }
            return {
              id: row.sandboxId!,
              sessionId: row.id,
              phase,
              tool: null as string | null,
              updatedAt: new Date().toISOString(),
              error,
              bootOutput: '',
            };
          }),
      ),
    })),
    probe: procedure.mutation((): Promise<{ output: string; isError: boolean }> => {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: '실행 점검은 브라우저 WASM 모드에서 지원합니다.',
      });
    }),
  }),
  skills: t.router({
    list: procedure.query(({ ctx }) => (ctx.skills ?? ctx.runtime.skills).list()),
    get: procedure.input(z.object({ id: z.uuid() })).query(async ({ ctx, input }) => {
      const row = await (ctx.skills ?? ctx.runtime.skills).get(input.id);
      return { ...row, updatedAt: row.updatedAt.toISOString() };
    }),
    create: procedure
      .input(skillBundle)
      .mutation(({ ctx, input }) => (ctx.skills ?? ctx.runtime.skills).save(input)),
    update: procedure
      .input(skillBundle.extend({ id: z.uuid(), revision: z.number().int().positive() }))
      .mutation(({ ctx, input }) => (ctx.skills ?? ctx.runtime.skills).save(input)),
    publish: procedure
      .input(z.object({ id: z.uuid(), revision: z.number().int().positive() }))
      .mutation(({ ctx, input }) =>
        (ctx.skills ?? ctx.runtime.skills).publish(input.id, input.revision),
      ),
    delete: procedure
      .input(z.object({ id: z.uuid(), revision: z.number().int().positive() }))
      .mutation(({ ctx, input }) =>
        (ctx.skills ?? ctx.runtime.skills).delete(input.id, input.revision),
      ),
  }),
  configuration: procedure.query(({ ctx }) => ({
    model: ctx.config.LLM_MODEL_ID,
    uploadMaxBytes: ctx.config.UPLOAD_MAX_BYTES,
  })),
  sessions: t.router({
    list: procedure.query(({ ctx }) => ctx.runtime.repository.list()),
    create: procedure
      .input(createSessionInput)
      .mutation(({ ctx, input }) =>
        ctx.runtime.library.exclusive(() =>
          ctx.runtime.repository.create(input.title, input.projectId),
        ),
      ),
    move: ownedProcedure
      .input(libraryScope)
      .mutation(({ ctx, input }) => ctx.runtime.moveSession(input.sessionId, input.projectId)),
    delete: procedure.input(sessionInput).mutation(async ({ ctx, input }) => {
      await ctx.runtime.deleteSession(input.sessionId);
      return { ok: true as const };
    }),
    rename: ownedProcedure
      .input(z.object({ title: z.string().trim().min(1).max(100) }))
      .mutation(({ ctx, input }) => ctx.runtime.repository.rename(input.sessionId, input.title)),
    snapshot: ownedProcedure.query(({ ctx, input }) => ctx.runtime.snapshot(input.sessionId)),
    history: ownedProcedure
      .input(z.object({ before: z.number().int().min(2).max(Number.MAX_SAFE_INTEGER) }))
      .query(({ ctx, input }) => ctx.runtime.history(input.sessionId, input.before)),
    submit: ownedProcedure.input(submitInput).mutation(async ({ ctx, input }) => {
      const request = await ctx.runtime.repository.enqueue(
        input.sessionId,
        input.requestId,
        input.text,
        input.skillIds,
        ctx.skills ?? ctx.runtime.skills,
      );
      ctx.runtime.kick(input.sessionId);
      const item: QueueItem = {
        id: request.id,
        text: request.text,
        status: request.status,
        createdAt: request.created_at.toISOString(),
      };
      return item;
    }),
    stop: ownedProcedure.mutation(async ({ ctx, input }) => {
      await ctx.runtime.stop(input.sessionId);
      return { ok: true as const };
    }),
    resume: ownedProcedure.input(resumeInput).mutation(async ({ ctx, input }) => {
      await ctx.runtime.resume(input.sessionId, input);
      return { ok: true as const };
    }),
    events: ownedProcedure
      .input(z.object({ after: z.string().default('0'), lastEventId: z.string().nullish() }))
      .subscription(async function* ({ ctx, input, signal }) {
        let cursor = eventCursor(input.lastEventId ?? input.after);
        while (!signal?.aborted) {
          if (!(await ctx.authorized())) return;
          try {
            if ((await ctx.runtime.repository.owned(input.sessionId)).status === 'deleting') return;
          } catch (error) {
            if (error instanceof AppError && error.code === 'session_not_found') return;
            throw error;
          }
          const events = await ctx.runtime.repository.events(input.sessionId, cursor);
          for (const event of events) {
            cursor = event.id;
            yield tracked(event.id, event);
          }
          if (events.length < 100) {
            try {
              await sleep(400, undefined, { signal });
            } catch (error) {
              if (signal?.aborted) return;
              throw error;
            }
          }
        }
      }),
  }),
  projects: t.router({
    list: procedure.query(({ ctx }) => ctx.runtime.library.database.projects()),
    create: procedure
      .input(z.object({ name: z.string().trim().min(1).max(100) }))
      .mutation(({ ctx, input }) =>
        ctx.runtime.library.exclusive(() => ctx.runtime.library.database.createProject(input.name)),
      ),
    rename: procedure
      .input(z.object({ projectId: z.uuid(), name: z.string().trim().min(1).max(100) }))
      .mutation(({ ctx, input }) =>
        ctx.runtime.library.exclusive(() =>
          ctx.runtime.library.database.renameProject(input.projectId, input.name),
        ),
      ),
    delete: procedure.input(z.object({ projectId: z.uuid() })).mutation(async ({ ctx, input }) => {
      await ctx.runtime.deleteProject(input.projectId);
      return { ok: true as const };
    }),
    members: procedure
      .input(z.object({ projectId: z.uuid() }))
      .query(({ ctx, input }) =>
        ctx.runtime.library.exclusive(() => ctx.runtime.library.database.members(input.projectId)),
      ),
    addMember: procedure
      .input(z.object({ projectId: z.uuid(), email }))
      .mutation(async ({ ctx, input }) => {
        await ctx.runtime.library.exclusive(() =>
          ctx.runtime.library.database.addMember(input.projectId, input.email),
        );
        return { ok: true as const };
      }),
    removeMember: procedure
      .input(z.object({ projectId: z.uuid(), userId: z.uuid() }))
      .mutation(async ({ ctx, input }) => {
        await ctx.runtime.library.exclusive(() =>
          ctx.runtime.library.database.removeMember(input.projectId, input.userId),
        );
        return { ok: true as const };
      }),
  }),
  admin: t.router({
    users: adminProcedure.query(({ ctx }) => ctx.accounts.database.users()),
    invite: adminProcedure.input(z.object({ email })).mutation(async ({ ctx, input }) => ({
      token: await ctx.accounts.invite(ctx.actor, input.email),
      expiresInHours: 24,
    })),
    setDisabled: adminProcedure
      .input(z.object({ userId: z.uuid(), disabled: z.boolean() }))
      .mutation(async ({ ctx, input }) => {
        await ctx.accounts.database.setDisabled(input.userId, input.disabled);
        if (input.disabled) await ctx.runtimes.stop(input.userId);
        return { ok: true as const };
      }),
    audit: adminProcedure
      .input(
        z.object({
          before: z
            .string()
            .regex(/^[1-9][0-9]{0,18}$/)
            .optional(),
        }),
      )
      .query(({ ctx, input }) => ctx.accounts.database.auditLog(input.before)),
    metrics: adminProcedure.query(({ ctx }) => ctx.accounts.database.metrics()),
  }),
  library: t.router({
    list: procedure
      .input(libraryScope)
      .query(({ ctx, input }) =>
        ctx.runtime.library.exclusive(async () =>
          (await ctx.runtime.library.database.files(input.projectId)).map(
            ({ objectKey: _key, ...file }) => file,
          ),
        ),
      ),
    delete: procedure
      .input(z.object({ fileId: z.uuid() }))
      .mutation(({ ctx, input }) => ctx.runtime.library.deleteFile(input.fileId)),
    addResult: ownedProcedure
      .input(
        libraryScope.extend({
          path: z.string().min(1).max(2048),
          name: libraryFilename,
          replace: z.boolean().default(false),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        if (['running', 'provisioning', 'interrupted'].includes(ctx.session.status))
          throw new AppError(
            409,
            'session_busy',
            '작업 실행과 복구를 마친 뒤 결과물을 자료에 추가하십시오.',
          );
        const data = await ctx.runtime.sandbox.read(
          ctx.session,
          input.path,
          ctx.config.UPLOAD_MAX_BYTES,
        );
        return ctx.runtime.library.save(input.projectId, input.name, data, input.replace);
      }),
  }),
  files: t.router({
    artifacts: ownedProcedure.query(({ ctx, input }) =>
      ctx.runtime.library.database.artifacts(input.sessionId),
    ),
    list: ownedProcedure
      .input(z.object({ path: z.string().max(2048).default('.') }))
      .query(({ ctx, input }) =>
        ctx.session.sandboxId ? ctx.runtime.sandbox.list(ctx.session, input.path) : [],
      ),
  }),
});
export type AppRouter = typeof appRouter;
