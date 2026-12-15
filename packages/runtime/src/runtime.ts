import {
  Harness,
  createRegistry,
  defineExtension,
  ROOT_CONVERSATION_ID,
  type EntryId,
  type Conversation,
  type ToolRegistration,
  type ToolExecutionResult,
  type Submission,
  type SubmissionId,
} from '@earendil-works/pi-durable';
import { CodingTools } from '@earendil-works/pi-durable/tools';
import { BACKGROUND_CONTEXT, awaitWithContext } from '@earendil-works/chord/context';
import type { Context } from '@earendil-works/chord';
import type { Config } from '@workspace/contracts/config';
import type { Snapshot } from '@workspace/contracts';
import { AppError, ErrorReporter, OperationFailure } from '@workspace/contracts/errors';
import { Repository, summary, type SessionRow } from '@workspace/persistence/repository';
import { PostgresStorage } from '@workspace/persistence/pi-storage';
import { OpenShell, type SandboxSession } from '@workspace/sandbox';
import { configuredModels } from './models.js';
import { persistedProjection, projectEntries } from './projection.js';
import { LibraryLock, LibraryService } from './library.js';
import { artifactTool } from './artifacts.js';
import { SkillRepository } from '@workspace/persistence/skills';
import { prepareSkills, registerSkillTool, skillPrompt } from './skills.js';

interface SessionRuntime {
  storage: PostgresStorage;
  harness?: Harness;
  root?: Conversation;
  projectionLine: Promise<void>;
  users: number;
}
interface ToolRow {
  status: string;
  result: ToolExecutionResult | null;
}
const context = BACKGROUND_CONTEXT;
const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const workspaceInstructions =
  'Complete the requested task to the end. Tools run in an isolated Linux sandbox. /workspace/common holds the personal shared library files and /workspace/project holds the current project library files. Both library folders are read-only. Copy a file to /workspace/work before modifying it. Save final results in /workspace/work/results and temporary files in /workspace/work/tmp. For every finished result file, mark its path and title with the mark_final_result tool. The user chooses whether to add a file to the shared or project library. Because a task can be moved to another project, work from the current library folders on every request. Do not change system packages; use a Python virtual environment or project dependencies. Outbound network access is limited to an allowlist. Do not request or print secrets. Explain the result file paths and what you did in Korean.';

export class RuntimeGroup {
  readonly runtimes = new Set<AgentRuntime>();
  readonly libraryLock = new LibraryLock();
}

export class AgentRuntime {
  logger: { error(fields: Record<string, unknown>, message: string): void } = console;
  readonly errors = new ErrorReporter(() => this.logger);
  private sessions = new Map<string, Promise<SessionRuntime>>();
  private processing = new Map<string, Promise<void>>();
  private controls = new Map<string, Promise<unknown>>();
  private closing = new Map<string, Promise<void>>();
  private pendingSessions = new Set<string>();
  private pausedSessions = new Set<string>();
  private preparing = new Map<string, Promise<SandboxSession>>();
  private uploads = new Set<Promise<void>>();
  private deleting = new Set<string>();
  private sessionOperations = new Map<string, Set<Promise<unknown>>>();
  private stopping = false;
  readonly library: LibraryService;
  readonly skills: SkillRepository;
  constructor(
    public repository: Repository,
    public sandbox: OpenShell,
    private config: Config,
    private group = new RuntimeGroup(),
  ) {
    group.runtimes.add(this);
    this.library = new LibraryService(repository, sandbox, config, this.errors, group.libraryLock);
    this.skills = new SkillRepository(repository.pool, {
      userId: repository.ownerId,
      workspaceId: config.DEFAULT_WORKSPACE_ID,
    });
  }

  async initialize() {
    await this.repository.initialize();
    await this.skills.initializeDefault();
    await this.library.initialize();
    await this.repository.recoverInterrupted();
    for (const project of await this.library.database.projects()) {
      if (project.owned && project.status === 'deleting') {
        try {
          await this.deleteProject(project.id);
        } catch (error) {
          this.errors.report(error, { event: 'project_deletion_failed', projectId: project.id });
        }
      }
    }
    for (const session of await this.repository.all()) {
      if (session.status === 'deleting') {
        try {
          await this.deleteSession(session.id);
        } catch (error) {
          this.errors.report(error, { event: 'session_deletion_failed', sessionId: session.id });
        }
      } else if (['running', 'provisioning', 'idle'].includes(session.status))
        this.kick(session.id);
    }
  }
  sessionOperation<T>(id: string, work: (session: SessionRow) => Promise<T>): Promise<T> {
    const operation = (async () => {
      if (this.stopping) throw new AppError(503, 'server_stopping', '서버를 종료하고 있습니다.');
      const session = await this.repository.owned(id);
      if (this.deleting.has(id) || session.status === 'deleting')
        throw new AppError(409, 'session_deleting', '채팅과 샌드박스를 삭제 중입니다.');
      if (session.projectId) await this.library.database.project(session.projectId);
      return work(session);
    })();
    const pending = this.sessionOperations.get(id) ?? new Set<Promise<unknown>>();
    pending.add(operation);
    this.sessionOperations.set(id, pending);
    void operation
      .finally(() => {
        pending.delete(operation);
        if (!pending.size) this.sessionOperations.delete(id);
      })
      .catch(() => undefined);
    return operation;
  }
  async deleteSession(id: string): Promise<void> {
    await this.repository.owned(id);
    if (this.stopping) throw new AppError(503, 'server_stopping', '서버를 종료하고 있습니다.');
    if (this.deleting.has(id))
      throw new AppError(409, 'session_deleting', '채팅과 샌드박스를 삭제 중입니다.');
    this.deleting.add(id);
    try {
      await this.control(id, async () => {
        await this.repository.status(id, 'deleting');
        this.pausedSessions.add(id);
        this.pendingSessions.delete(id);
        const slot = await this.sessions.get(id);
        await slot?.root?.abort(context);
        await this.processing.get(id);
      });
      await Promise.allSettled(this.sessionOperations.get(id) ?? []);
      await this.closing.get(id);
      await this.control(id, async () => {
        const session = await this.repository.owned(id);
        await this.sandbox.deleteSession(session);
        await this.repository.deleteSession(id);
        this.pausedSessions.delete(id);
      });
    } finally {
      this.deleting.delete(id);
    }
  }
  async deleteProject(id: string): Promise<void> {
    await this.library.exclusive(() => this.library.database.markDeleting(id));
    for (const session of (await this.repository.all()).filter(
      (session) => session.projectId === id,
    ))
      await this.deleteSession(session.id);
    await this.library.exclusive(async () => {
      await this.library.database.finishDeleting(id);
      await this.library.collect();
    });
  }
  moveSession(id: string, projectId: string | null) {
    return this.control(id, () =>
      this.library.exclusive(async () => {
        const session = await this.repository.owned(id);
        const pending = await this.repository.next(id);
        if (this.processing.has(id) || pending?.library_prepared || session.status !== 'idle')
          throw new AppError(409, 'session_busy', '실행 또는 복구를 마친 뒤 작업을 이동하십시오.');
        await this.library.database.move(id, projectId);
        return summary(await this.repository.owned(id));
      }),
    );
  }
  private async stored(id: string): Promise<SessionRuntime> {
    if (this.stopping) throw new AppError(503, 'server_stopping', '서버를 종료하고 있습니다.');
    await this.closing.get(id);
    if (this.stopping) throw new AppError(503, 'server_stopping', '서버를 종료하고 있습니다.');
    let pending = this.sessions.get(id);
    if (!pending) {
      pending = PostgresStorage.open(this.repository.database.storagePool, id).then((storage) => {
        const slot: SessionRuntime = { storage, projectionLine: Promise.resolve(), users: 0 };
        storage.beforeClose = () => slot.projectionLine;
        storage.onCommit = () => {
          slot.projectionLine = slot.projectionLine
            .then(async () => {
              const projection = await persistedProjection(storage);
              await this.repository.event(id, 'conversation.changed', {
                messages: projection.messages,
              });
              for (const tool of projection.live?.tools ?? []) {
                if (tool.output !== undefined) {
                  await this.repository.pool.query(
                    `UPDATE app.tools SET output=$3 WHERE session_id=$1 AND call_id=$2 AND status='running'`,
                    [id, tool.callId, tool.output],
                  );
                  await this.repository.event(id, 'tool.output', {
                    callId: tool.callId,
                    output: tool.output,
                  });
                }
              }
            })
            .catch(
              this.errors.handle({ event: 'projection_failed', sessionId: id }, async () => {
                await this.repository.status(id, 'error');
              }),
            );
        };
        return slot;
      });
      this.sessions.set(id, pending);
      pending.catch(() => this.sessions.delete(id));
    }
    const slot = await pending;
    slot.users++;
    return slot;
  }
  private async release(id: string, slot: SessionRuntime) {
    slot.users--;
    if (slot.users > 0 || this.stopping) return;
    this.sessions.delete(id);
    const close = (async () => {
      await slot.harness?.close(context);
      await slot.projectionLine;
      slot.storage.onCommit = undefined;
      await slot.storage.close(context);
    })();
    this.closing.set(id, close);
    try {
      await close;
    } finally {
      this.closing.delete(id);
    }
  }
  async snapshot(id: string): Promise<Snapshot> {
    await this.repository.owned(id);
    const cursor = await this.repository.cursor(id);
    const session = await this.repository.owned(id);
    const slot = await this.stored(id);
    try {
      const projection = await persistedProjection(slot.storage);
      return {
        session: summary(session),
        messages: projection.messages,
        queue: await this.repository.queue(id),
        tools: await this.repository.toolCalls(id),
        cursor,
        before: projection.before,
      };
    } finally {
      await this.release(id, slot);
    }
  }
  async history(id: string, before: number) {
    await this.repository.owned(id);
    const slot = await this.stored(id);
    try {
      const page = await slot.storage.scanEntries(
        {
          conversationId: ROOT_CONVERSATION_ID,
          maxEntryId: (before - 1) as EntryId,
          order: 'descending',
        },
        200,
        undefined,
        context,
      );
      return {
        messages: projectEntries([...page.items].reverse()),
        before: page.next ? page.items.at(-1)?.id : undefined,
      };
    } finally {
      await this.release(id, slot);
    }
  }
  private async open(session: SessionRow) {
    const slot = await this.stored(session.id);
    try {
      if (this.stopping || this.pausedSessions.has(session.id))
        throw new AppError(409, 'session_paused', '작업 실행을 중지했습니다.');
      if (slot.harness && slot.root) return { slot, harness: slot.harness, root: slot.root };
      if (
        !(await this.repository.transition(session.id, 'provisioning', [
          'idle',
          'running',
          'provisioning',
        ]))
      )
        throw new AppError(409, 'session_paused', '작업 실행을 중지했습니다.');
      const bound = await this.prepareSandbox(session.id);
      if (this.stopping || this.pausedSessions.has(session.id))
        throw new AppError(409, 'session_paused', '작업 실행을 중지했습니다.');
      await this.sandbox.prepareLibrary(bound);
      const env = await this.sandbox.environment(bound, true);
      const registry = createRegistry();
      const tools: ToolRegistration[] = [
        ...(CodingTools.tools ?? []),
        artifactTool(this.library.database, this.sandbox, bound),
        registerSkillTool(this.skills, this.sandbox, bound),
      ].map((original) => {
        const tool = original as ToolRegistration;
        const timeout = this.config.TOOL_TIMEOUT_SECONDS;
        const execute: ToolRegistration['execute'] = async (args, api, ctx) => {
          const existing = (
            await this.repository.pool.query<ToolRow>(
              'SELECT status,result FROM app.tools WHERE session_id=$1 AND call_id=$2',
              [session.id, api.callId],
            )
          ).rows[0];
          if (existing?.result && ['completed', 'accepted'].includes(existing.status))
            return existing.result;
          if (existing?.status === 'interrupted' || existing?.status === 'running') {
            await this.repository.transition(session.id, 'interrupted', [
              'idle',
              'running',
              'provisioning',
            ]);
            const recovered = await this.waitForDecision(session.id, api.callId, ctx);
            if (recovered.result && recovered.status === 'accepted') return recovered.result;
          }
          await this.repository.pool.query(
            `INSERT INTO app.tools(session_id,call_id,task_id,name,arguments,status) VALUES ($1,$2,$3,$4,$5::jsonb,'running')
          ON CONFLICT(session_id,call_id) DO UPDATE SET status='running',result=NULL,output=''`,
            [session.id, api.callId, api.taskId, tool.name, JSON.stringify(args)],
          );
          await this.auditTool('tool.started', session.id, 'ok');
          await this.repository.event(session.id, 'tool.started', {
            callId: api.callId,
            name: tool.name,
            arguments: args,
          });
          let uncertain = false;
          const guardedEnv = new Proxy(env, {
            get(target, property, receiver) {
              if (property === 'exec')
                return async (...parameters: Parameters<typeof env.exec>) => {
                  const [command, options, commandContext] = parameters;
                  const result = await target.exec(
                    command,
                    {
                      ...options,
                      timeout: Math.min(options?.timeout ?? Number.MAX_SAFE_INTEGER, timeout),
                    },
                    commandContext,
                  );
                  if (!result.ok && ['unknown', 'timeout'].includes(result.error.code))
                    uncertain = true;
                  return result;
                };
              const value: unknown = Reflect.get(target, property, receiver);
              if (
                typeof value === 'function' &&
                [
                  'writeFile',
                  'appendFile',
                  'truncateFile',
                  'renameFile',
                  'remove',
                  'createDir',
                ].includes(String(property))
              )
                return async (...parameters: unknown[]) => {
                  const result: unknown = await value.apply(target, parameters);
                  if (
                    result &&
                    typeof result === 'object' &&
                    'ok' in result &&
                    !result.ok &&
                    'error' in result &&
                    result.error &&
                    typeof result.error === 'object' &&
                    'code' in result.error &&
                    result.error.code === 'unknown'
                  )
                    uncertain = true;
                  return result;
                };
              return typeof value === 'function' ? value.bind(target) : value;
            },
          });
          let result: ToolExecutionResult;
          try {
            result = await tool.execute(args, { ...api, env: guardedEnv }, ctx);
            if (result.isError)
              this.errors.report(
                new OperationFailure(
                  'tool_error',
                  result.diagnostics?.map((diagnostic) => diagnostic.message).join('\n') ||
                    undefined,
                ),
                { event: 'tool_result_failed', sessionId: session.id, callId: api.callId },
              );
          } catch (error) {
            if (ctx.abortSignal?.aborted) {
              if (this.stopping)
                await this.repository.pool.query(
                  `UPDATE app.tools SET status='interrupted' WHERE session_id=$1 AND call_id=$2`,
                  [session.id, api.callId],
                );
              else
                await this.finishTool(session.id, api.callId, {
                  isError: true,
                  output: [
                    {
                      type: 'text',
                      text: 'The user stopped the tool execution. Some changes may remain in files.',
                    },
                  ],
                });
              throw error;
            }
            this.errors.report(error, {
              event: 'tool_execution_failed',
              sessionId: session.id,
              callId: api.callId,
            });
            uncertain = tool.name !== 'read';
            result = {
              isError: true,
              output: [{ type: 'text', text: 'The tool execution result cannot be confirmed.' }],
            };
          }
          if (uncertain && !ctx.abortSignal?.aborted) {
            await this.repository.pool.query(
              `UPDATE app.tools SET status='interrupted' WHERE session_id=$1 AND call_id=$2`,
              [session.id, api.callId],
            );
            await this.repository.transition(session.id, 'interrupted', [
              'idle',
              'running',
              'provisioning',
            ]);
            const decision = await this.waitForDecision(session.id, api.callId, ctx);
            if (decision.status === 'accepted' && decision.result) result = decision.result;
            else return execute(args, api, ctx);
          }
          if (this.stopping && ctx.abortSignal?.aborted) {
            await this.repository.pool.query(
              `UPDATE app.tools SET status='interrupted' WHERE session_id=$1 AND call_id=$2`,
              [session.id, api.callId],
            );
            throw new Error('Tool interrupted by server shutdown');
          }
          await this.finishTool(session.id, api.callId, result);
          if (tool.name === 'register_skill' && !result.isError)
            await this.repository.event(session.id, 'skills.changed', {});
          return result;
        };
        return { ...tool, replay: 'safe', executionMode: 'sequential', execute };
      });
      registry.install(defineExtension({ name: 'workspace-tools', tools }));
      if (this.stopping || this.pausedSessions.has(session.id))
        throw new AppError(409, 'session_paused', '작업 실행을 중지했습니다.');
      slot.harness = await Harness.open(
        slot.storage,
        {
          models: configuredModels(this.config),
          registry,
          identity: { attribution: null },
          env: () => env,
          settings: {
            toolExecution: 'sequential',
            followUpMode: 'one-at-a-time',
            afterFailedRun: 'keep',
            stream: {
              timeoutMs: this.config.LLM_TIMEOUT_MS,
              maxRetries: 0,
              headers: this.config.LLM_HEADERS,
            },
            retry: { enabled: true, maxRetries: this.config.LLM_MAX_RETRIES, baseDelayMs: 1000 },
            compaction: {
              reserveTokens: Math.min(
                this.config.LLM_MAX_OUTPUT_TOKENS,
                Math.floor(this.config.LLM_CONTEXT_WINDOW / 4),
              ),
              keepRecentTokens: Math.min(16000, Math.floor(this.config.LLM_CONTEXT_WINDOW / 4)),
            },
            progress: { partialIntervalMs: 200, outputIntervalMs: 300, persistWithinMs: 0 },
          },
          onReport: (report) => {
            this.errors.report(report.error, {
              event: 'pi_report',
              sessionId: session.id,
              kind: report.kind,
            });
            if (report.kind === 'storage_failed')
              void this.repository
                .status(session.id, 'error')
                .catch(
                  this.errors.handle({ event: 'status_update_failed', sessionId: session.id }),
                );
          },
        },
        context,
      );
      slot.root = await slot.harness.root(context, {
        agent: {
          model: { provider: 'workspace', modelId: this.config.LLM_MODEL_ID },
          cwd: '/workspace/work',
          maxTurns: 100,
          instructions: workspaceInstructions,
        },
      });
      await slot.root.configure(
        {
          model: { provider: 'workspace', modelId: this.config.LLM_MODEL_ID },
          cwd: '/workspace/work',
          instructions: workspaceInstructions,
        },
        context,
      );
      return { slot, harness: slot.harness, root: slot.root };
    } catch (error) {
      await this.release(session.id, slot);
      throw error;
    }
  }
  private async auditTool(action: string, id: string, outcome: 'ok' | 'error') {
    await this.repository
      .audit(action, outcome, id)
      .catch(this.errors.handle({ event: 'audit_write_failed', sessionId: id }));
  }
  private async finishTool(id: string, callId: string, result: ToolExecutionResult) {
    const output = (result.output ?? [])
      .filter((block) => block.type === 'text')
      .map((block) => block.text)
      .join('\n')
      .slice(-100000);
    await this.repository.pool.query(
      `UPDATE app.tools SET status='completed',result=$3::jsonb,output=$4 WHERE session_id=$1 AND call_id=$2`,
      [id, callId, JSON.stringify(result), output],
    );
    await this.auditTool('tool.completed', id, result.isError ? 'error' : 'ok');
    await this.repository.event(id, 'tool.completed', { callId });
    await this.repository.event(id, 'files.changed', {});
  }
  private async waitForDecision(id: string, callId: string, ctx: Context): Promise<ToolRow> {
    for (;;) {
      const row = (
        await this.repository.pool.query<ToolRow>(
          'SELECT status,result FROM app.tools WHERE session_id=$1 AND call_id=$2',
          [id, callId],
        )
      ).rows[0];
      if (row && ['retry', 'accepted'].includes(row.status)) return row;
      await awaitWithContext(delay(500), ctx);
    }
  }
  kick(id: string) {
    if (
      this.stopping ||
      this.deleting.has(id) ||
      this.pausedSessions.has(id) ||
      this.processing.has(id)
    )
      return;
    let running = 0;
    for (const runtime of this.group.runtimes) running += runtime.processing.size;
    if (running >= this.config.MAX_CONCURRENT_SESSIONS) {
      this.pendingSessions.add(id);
      return;
    }
    this.pendingSessions.delete(id);
    const pending = this.process(id)
      .catch(
        this.errors.handle({ event: 'session_execution_failed', sessionId: id }, async () => {
          if (
            !this.stopping &&
            !this.pausedSessions.has(id) &&
            (await this.repository.transition(id, 'error', ['idle', 'running', 'provisioning']))
          )
            await this.repository.event(id, 'error', {
              message:
                '작업을 실행하지 못했습니다. 연결 설정과 서버 로그를 확인한 뒤 재개하십시오.',
            });
        }),
      )
      .finally(() => {
        this.processing.delete(id);
        for (const runtime of this.group.runtimes) {
          const next = runtime.pendingSessions.values().next().value;
          if (next) runtime.kick(next);
        }
        if (!this.stopping && !this.deleting.has(id))
          void this.repository
            .owned(id)
            .then(async (row) => {
              if (['idle', 'running'].includes(row.status) && (await this.repository.next(id)))
                this.kick(id);
            })
            .catch(this.errors.handle({ event: 'queue_check_failed', sessionId: id }));
      });
    this.processing.set(id, pending);
  }
  private async process(id: string) {
    const session = await this.repository.owned(id);
    if (
      this.stopping ||
      this.pausedSessions.has(id) ||
      ['paused', 'interrupted', 'error', 'deleting'].includes(session.status)
    )
      return;
    const first = await this.repository.next(id);
    if (!first) {
      if (session.status !== 'idle')
        await this.repository.transition(id, 'idle', ['running', 'provisioning']);
      return;
    }
    if (session.projectId) await this.library.database.project(session.projectId);
    const { slot, harness, root } = await this.open(session);
    try {
      if (
        this.stopping ||
        this.pausedSessions.has(id) ||
        ['paused', 'interrupted', 'error', 'deleting'].includes(
          (await this.repository.owned(id)).status,
        )
      )
        return;
      harness.resume();
      for (;;) {
        const current = await this.repository.owned(id);
        if (
          this.stopping ||
          this.pausedSessions.has(id) ||
          ['paused', 'interrupted', 'error', 'deleting'].includes(current.status)
        )
          return;
        const request = await this.repository.next(id);
        if (!request) {
          await this.repository.transition(id, 'idle', ['running', 'provisioning']);
          return;
        }
        if (!request.library_prepared && !request.submission_id && request.kind !== 'continue') {
          try {
            await this.library.sync(current);
            await prepareSkills(this.sandbox, current, request.request_id, request.skills);
            await this.repository.markLibraryPrepared(request.id);
          } catch (error) {
            this.errors.report(error, { event: 'library_sync_failed', sessionId: id });
            await this.repository.transition(id, 'error', ['idle', 'running', 'provisioning']);
            await this.repository.event(id, 'error', {
              message:
                '자료 또는 스킬 파일을 준비하지 못했습니다. 저장소·샌드박스 연결을 확인한 뒤 작업을 재개하십시오. 요청은 대기열에 보관했습니다.',
            });
            return;
          }
        }
        if (!(await this.repository.transition(id, 'running', ['idle', 'running', 'provisioning'])))
          return;
        let submission: Submission | undefined;
        if (request.submission_id)
          submission = await harness.submission(
            Number(request.submission_id) as SubmissionId,
            context,
          );
        if (this.pausedSessions.has(id) || this.stopping) return;
        if (!submission)
          submission = await root.submit(
            request.kind === 'continue'
              ? { type: 'continue', requestId: request.request_id }
              : {
                  type: 'input',
                  content: skillPrompt(request.text, request.request_id, request.skills),
                  ...(request.skills.length
                    ? {
                        entry: {
                          kind: 'workspace.skill-input',
                          data: {
                            text: request.text,
                            skillNames: request.skills.map((skill) => skill.name),
                          },
                        },
                      }
                    : {}),
                  requestId: request.request_id,
                  whenBusy: 'followUp',
                },
            context,
          );
        await this.repository.setRequest(request.id, 'running', submission.id);
        await this.repository.event(id, 'queue.changed', {});
        const settled = await submission.wait(context);
        const latest = await this.repository.owned(id);
        await this.repository.setRequest(
          request.id,
          settled.status === 'done' ? 'done' : latest.status === 'paused' ? 'cancelled' : 'failed',
        );
        await this.repository.event(id, 'queue.changed', {});
        if (latest.status === 'paused') return;
        this.errors.requireSuccess(settled);
      }
    } finally {
      await this.release(id, slot);
    }
  }
  private control<T>(id: string, action: () => Promise<T>): Promise<T> {
    const result = (this.controls.get(id) ?? Promise.resolve()).catch(() => undefined).then(action);
    this.controls.set(id, result);
    void result
      .finally(() => {
        if (this.controls.get(id) === result) this.controls.delete(id);
      })
      .catch(() => undefined);
    return result;
  }
  stop(id: string) {
    return this.control(id, async () => {
      const session = await this.repository.owned(id);
      if (this.deleting.has(id) || session.status === 'deleting')
        throw new AppError(409, 'session_deleting', '채팅과 샌드박스를 삭제 중입니다.');
      this.pausedSessions.add(id);
      this.pendingSessions.delete(id);
      await this.repository.status(id, 'paused');
      const slot = this.sessions.get(id) ? await this.sessions.get(id) : undefined;
      await slot?.root?.abort(context);
      await this.processing.get(id);
    });
  }
  resume(
    id: string,
    input: { decision: 'continue' | 'retry' | 'accept'; callId?: string; result?: string },
  ) {
    return this.control(id, async () => {
      const session = await this.repository.owned(id);
      if (this.deleting.has(id) || session.status === 'deleting')
        throw new AppError(409, 'session_deleting', '채팅과 샌드박스를 삭제 중입니다.');
      const interrupted = (await this.repository.toolCalls(id)).filter(
        (t) => t.status === 'interrupted',
      );
      if (interrupted.length && (input.decision === 'continue' || !input.callId))
        throw new AppError(
          409,
          'decision_required',
          '중단한 도구의 재실행 또는 결과 확인을 선택하십시오.',
        );
      if (input.callId) {
        if (!interrupted.some((t) => t.callId === input.callId))
          throw new AppError(
            409,
            'tool_not_interrupted',
            '확인이 필요한 도구 실행을 찾지 못했습니다.',
          );
        if (input.decision === 'accept' && !input.result?.trim())
          throw new AppError(400, 'result_required', '확인한 도구 결과를 입력하십시오.');
        await this.repository.pool.query(
          `UPDATE app.tools SET status=$3,result=$4::jsonb WHERE session_id=$1 AND call_id=$2`,
          [
            id,
            input.callId,
            input.decision === 'accept' ? 'accepted' : 'retry',
            input.decision === 'accept'
              ? JSON.stringify({ output: [{ type: 'text', text: input.result }] })
              : null,
          ],
        );
      }
      if ((await this.repository.toolCalls(id)).some((t) => t.status === 'interrupted')) return;
      if (input.decision === 'continue' && ['error', 'paused'].includes(session.status))
        await this.repository.enqueueContinuation(id);
      this.pausedSessions.delete(id);
      await this.repository.status(
        id,
        session.status === 'interrupted' && this.processing.has(id) ? 'running' : 'idle',
      );
      this.kick(id);
    });
  }
  private async prepareSandbox(id: string): Promise<SandboxSession> {
    let pending = this.preparing.get(id);
    if (!pending) {
      pending = (async () => {
        const session = await this.repository.owned(id);
        const sandboxId = await this.sandbox.ensure(session);
        await this.repository.bindSandbox(id, sandboxId);
        return { id, sandboxName: session.sandboxName, sandboxId };
      })();
      this.preparing.set(id, pending);
      void pending.finally(() => this.preparing.delete(id)).catch(() => undefined);
    }
    return pending;
  }
  upload(id: string, directory: string, filename: string, data: Buffer): Promise<void> {
    if (this.stopping)
      return Promise.reject(
        new AppError(
          503,
          'server_stopping',
          '서버를 종료하고 있습니다. 잠시 후 다시 시도하십시오.',
        ),
      );
    const operation = this.sessionOperation(id, () =>
      this.performUpload(id, directory, filename, data),
    );
    this.uploads.add(operation);
    void operation.finally(() => this.uploads.delete(operation)).catch(() => undefined);
    return operation;
  }
  private async performUpload(id: string, directory: string, filename: string, data: Buffer) {
    const session = await this.repository.owned(id);
    const fresh = !session.sandboxId;
    if (fresh) await this.repository.transition(id, 'provisioning', ['idle']);
    try {
      const bound = await this.prepareSandbox(id);
      await this.sandbox.prepareLibrary(bound);
      await this.sandbox.upload(bound, directory, filename, data);
      await this.repository.event(id, 'files.changed', {});
    } finally {
      if (fresh) await this.repository.transition(id, 'idle', ['provisioning']);
    }
  }
  async close() {
    this.stopping = true;
    this.pendingSessions.clear();
    const failures: unknown[] = [];
    const drain = async (work: Iterable<Promise<unknown>>) => {
      for (const result of await Promise.allSettled(work)) {
        if (result.status === 'rejected') failures.push(result.reason);
      }
    };
    await drain(
      [...this.sessions.values()].map(async (pending) => {
        const slot = await pending;
        await slot.harness?.close(context);
      }),
    );
    await drain(this.processing.values());
    await drain(this.controls.values());
    await drain(this.uploads);
    await drain(this.preparing.values());
    await drain(
      [...this.sessions.values()].map(async (pending) => {
        const slot = await pending;
        await slot.harness?.close(context);
        await slot.projectionLine;
        await slot.storage.close(context);
      }),
    );
    await drain(this.closing.values());
    await drain([...this.sessionOperations.values()].flatMap((operations) => [...operations]));
    this.group.runtimes.delete(this);
    await this.library.close();
    this.sandbox.close();
    if (failures.length) throw new AggregateError(failures, 'Runtime cleanup failed');
  }
}
