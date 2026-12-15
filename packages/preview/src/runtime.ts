import { Buffer } from 'buffer';
import { z } from 'zod';
import { PreviewStore, fail, session } from './store.ts';
import { emit, getSkill, pathInWorkspace, saveSkill, status } from './data.ts';
import { PreviewContainer, type ContainerResult } from './container.ts';
import { modelTurn } from './model.ts';
import { localModelTurn } from './local-model.ts';
import { defaultLocalModel } from './local-models.ts';
import { terminalTurn } from './terminal.ts';
import { demoTurn } from './demo.ts';
import type { Inputs, Session, State, StoredFile, WireMessage } from './types.ts';

const idleMs = 10 * 60 * 1000;
const isWork = (file: StoredFile) => file.path.startsWith('/workspace/work/');
const workPrint = (files: StoredFile[]) =>
  JSON.stringify(
    files
      .filter(isWork)
      .map((file) => [file.path, file.data.size, file.mtimeMs])
      .sort(),
  );
interface HeldContainer {
  vm: PreviewContainer;
  work: string;
  origins: string;
  timer?: ReturnType<typeof setTimeout>;
}

export class PreviewRuntime {
  private running = new Map<string, AbortController>();
  private containers = new Map<string, HeldContainer>();
  private close(id: string) {
    const held = this.containers.get(id);
    if (!held) return;
    clearTimeout(held.timer);
    this.containers.delete(id);
    held.vm.dispose();
  }
  /** Returns the chat container, or a new one when the saved work files or origins differ. */
  private async container(
    id: string,
    allowedOrigins: string[],
    synced: boolean,
    sandbox: 'almostnode' | 'wasm' = 'almostnode',
  ) {
    const files = session(await this.store.read(), id).files;
    const origins = JSON.stringify([sandbox, allowedOrigins]);
    const held = this.containers.get(id);
    if (held && held.work === workPrint(files) && held.origins === origins) {
      if (!synced) await held.vm.sync(files.filter((file) => !isWork(file)));
      return held;
    }
    this.close(id);
    const next = {
      vm: new PreviewContainer(files, allowedOrigins, new AbortController().signal, id, sandbox),
      work: workPrint(files),
      origins,
    };
    this.containers.set(id, next);
    return next;
  }
  private channel?: BroadcastChannel;
  constructor(readonly store: PreviewStore) {}
  private listen() {
    if (this.channel) return;
    this.channel = new BroadcastChannel(this.store.scope);
    this.channel.onmessage = ({ data }) => {
      if (data.type === 'stop') this.running.get(data.id)?.abort();
      if (data.type === 'kick') this.kick(data.id);
      if (data.type === 'reset') {
        for (const abort of this.running.values()) abort.abort();
        for (const id of [...this.containers.keys()]) this.close(id);
      }
      if (data.type === 'reload') location.replace('/');
    };
    window.addEventListener('workspace-preview-reset', () => {
      for (const abort of this.running.values()) abort.abort();
      for (const id of [...this.containers.keys()]) this.close(id);
    });
  }
  async submit(input: Inputs['sessions']['submit']) {
    this.listen();
    const result = await this.store.change((state) => {
      const row = session(state, input.sessionId);
      if (row.summary.status === 'deleting') fail('삭제 중인 작업입니다.', 'CONFLICT');
      const existing = row.requests.find((r) => r.id === input.requestId);
      if (existing) {
        if (
          existing.text !== input.text ||
          JSON.stringify(existing.skillIds) !== JSON.stringify(input.skillIds ?? [])
        )
          fail('같은 요청 ID의 본문이 다릅니다.', 'CONFLICT');
        return existing;
      }
      const skills = (input.skillIds ?? []).map((id) => {
        const skill = getSkill(state, id);
        return { id, name: skill.name, description: skill.description, files: skill.files };
      });
      const request = {
        id: input.requestId,
        text: input.text,
        skillIds: input.skillIds ?? [],
        skills,
        kind: 'input' as const,
        status: 'queued',
        createdAt: new Date().toISOString(),
        started: false,
      };
      row.requests.push(request);
      emit(state, input.sessionId, { type: 'queue.changed', data: {} });
      return request;
    });
    this.kick(input.sessionId);
    return { id: result.id, text: result.text, status: result.status, createdAt: result.createdAt };
  }
  kick(id: string) {
    this.listen();
    if (this.running.has(id)) return;
    const controller = new AbortController();
    this.running.set(id, controller);
    void this.store
      .lease(() =>
        this.store.lock(`session:${id}`, async () => {
          const state = await this.store.read();
          if (!state.sessions[id] || controller.signal.aborted) return;
          const generation = state.generation;
          await this.store.change((state) => this.interrupt(state, id), generation);
          while (!controller.signal.aborted) {
            const row = (await this.store.read()).sessions[id];
            if (!row || !['idle', 'running'].includes(row.summary.status)) break;
            const request = row.requests.find((r) => r.status === 'queued');
            if (!request) break;
            await this.run(id, request.id, generation, controller.signal);
          }
        }),
      )
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          console.error(
            'Preview execution failed',
            error instanceof Error ? error.name : 'unknown',
          );
      })
      .finally(() => {
        this.running.delete(id);
      });
  }
  private interrupt(state: State, id: string) {
    const row = session(state, id);
    const active = row.requests.find((r) => r.status === 'running');
    if (active) {
      active.status = 'interrupted';
      for (const tool of row.tools) if (tool.status === 'running') tool.status = 'interrupted';
      status(state, id, 'interrupted');
    }
  }
  async recover(id?: string) {
    this.listen();
    if (!navigator.locks) return;
    const ids = id ? [id] : Object.keys((await this.store.read()).sessions);
    for (const key of ids) {
      await navigator.locks.request(
        `${this.store.scope}:session:${key}`,
        { ifAvailable: true },
        async (lock) => {
          if (lock)
            await this.store.change((state) => {
              if (state.sessions[key]) this.interrupt(state, key);
            });
        },
      );
      const row = (await this.store.read()).sessions[key];
      if (row?.summary.status === 'idle' && row.requests.some((r) => r.status === 'queued'))
        this.kick(key);
    }
  }
  async stop(id: string) {
    this.listen();
    this.running.get(id)?.abort();
    this.channel!.postMessage({ type: 'stop', id });
    await this.store.change((state) => {
      const row = session(state, id);
      for (const request of row.requests)
        if (request.status === 'running') request.status = 'interrupted';
      for (const tool of row.tools) if (tool.status === 'running') tool.status = 'interrupted';
      status(
        state,
        id,
        row.tools.some((t) => t.status === 'interrupted') ? 'interrupted' : 'paused',
      );
    });
  }
  /** Stops every running request of a disabled user. */
  async stopUser(userId: string) {
    const ids = Object.values((await this.store.read()).sessions)
      .filter((row) => row.ownerId === userId && this.running.has(row.summary.id))
      .map((row) => row.summary.id);
    for (const id of ids) await this.stop(id);
  }
  async remove(id: string) {
    this.listen();
    await this.store.change((state) => {
      status(state, id, 'deleting');
    });
    this.running.get(id)?.abort();
    this.close(id);
    this.channel?.postMessage({ type: 'stop', id });
    await this.store.lock(`session:${id}`, () =>
      this.store.change((state) => {
        delete state.sessions[id];
      }),
    );
  }
  async resume(input: Inputs['sessions']['resume']) {
    this.listen();
    await this.store.lock(`session:${input.sessionId}`, () =>
      this.store.change((state) => {
        const row = session(state, input.sessionId);
        if (!['paused', 'interrupted', 'error'].includes(row.summary.status))
          fail('중단한 작업만 재개할 수 있습니다.', 'CONFLICT');
        const interrupted = row.tools.filter((tool) => tool.status === 'interrupted');
        if (input.decision === 'continue' && interrupted.length)
          fail('결과가 불명확한 명령을 먼저 확인하십시오.', 'CONFLICT');
        if (input.decision !== 'continue') {
          const tool =
            interrupted.find((tool) => tool.callId === input.callId) ??
            fail('확인할 도구를 찾을 수 없습니다.');
          tool.status = input.decision === 'retry' ? 'retry' : 'accepted';
          if (input.decision === 'accept') tool.output = input.result ?? '';
        }
        if (row.tools.some((tool) => tool.status === 'interrupted')) return;
        row.requests.push({
          id: crypto.randomUUID(),
          text: '',
          skillIds: [],
          skills: [],
          kind: 'continue',
          started: false,
          status: 'queued',
          createdAt: new Date().toISOString(),
        });
        status(state, input.sessionId, 'idle');
      }),
    );
    this.kick(input.sessionId);
  }
  private async run(id: string, requestId: string, generation: string, signal: AbortSignal) {
    let synced = false;
    const closeOnAbort = () => this.close(id);
    signal.addEventListener('abort', closeOnAbort, { once: true });
    clearTimeout(this.containers.get(id)?.timer);
    const change = <T>(work: (state: State, row: Session) => T) =>
      this.store.change((state) => {
        signal.throwIfAborted();
        return work(state, session(state, id));
      }, generation);
    try {
      await change((state, row) => {
        const request = row.requests.find((r) => r.id === requestId)!;
        request.status = 'running';
        status(state, id, 'running');
        if (request.kind === 'input' && !request.started) {
          request.started = true;
          row.messages.push({
            id: `${row.messages.length + 1}:user`,
            role: 'user',
            text: request.text,
          });
          row.wire.push({ role: 'user', content: request.text });
          row.files = row.files.filter((file) => file.path.startsWith('/workspace/work/'));
          for (const file of Object.values(state.library))
            if (
              file.projectId
                ? file.projectId === row.summary.projectId
                : file.ownerId === row.ownerId
            )
              row.files.push({
                path: `/workspace/${file.projectId ? 'project' : 'common'}/${file.name}`,
                data: file.data,
                mtimeMs: Date.now(),
              });
          for (const skill of request.skills)
            for (const file of skill.files)
              row.files.push({
                path: `/workspace/skills/${request.id}/${skill.id}/${file.path}`,
                data: new Blob([new Uint8Array(Buffer.from(file.data, 'base64'))]),
                mtimeMs: Date.now(),
              });
          if (request.skills.length)
            row.wire.push({
              role: 'system',
              content: request.skills
                .map(
                  (skill) =>
                    `Apply skill ${skill.name} at /workspace/skills/${request.id}/${skill.id}/SKILL.md:\n${Buffer.from(skill.files.find((file) => file.path === 'SKILL.md')!.data, 'base64').toString('utf8')}`,
                )
                .join('\n\n'),
            });
        }
        emit(state, id, { type: 'conversation.changed', data: { messages: row.messages } });
      });
      const state = await this.store.read();
      const settings = state.settings;
      const execute = async (call: NonNullable<WireMessage['tool_calls']>[number]) => {
        const tool = await change((state, row) => {
          const old = row.tools.find((t) => t.callId === call.id);
          if (old && ['completed', 'accepted'].includes(old.status)) return old;
          if (old && old.status !== 'retry')
            fail('도구 결과를 확인한 뒤 재실행하십시오.', 'CONFLICT');
          const args = z.record(z.string(), z.unknown()).parse(JSON.parse(call.function.arguments));
          const tool = old ?? {
            callId: call.id,
            name: call.function.name,
            arguments: args,
            status: 'running' as const,
            output: '',
          };
          tool.status = 'running';
          if (!old) row.tools.push(tool);
          emit(state, id, {
            type: 'tool.started',
            data: { callId: tool.callId, name: tool.name, arguments: tool.arguments },
          });
          return tool;
        });
        if (tool.status === 'running') {
          let result: ContainerResult;
          try {
            const held = await this.container(
              id,
              settings.allowedOrigins,
              synced,
              settings.sandbox,
            );
            synced = true;
            result = await held.vm.execute(tool.name, tool.arguments);
          } catch (error) {
            this.close(id);
            throw error;
          }
          const files = result.files.map((file) => ({
            ...file,
            data: new Blob([new Uint8Array(Buffer.from(file.data, 'base64'))]),
          }));
          const held = this.containers.get(id);
          if (held) held.work = workPrint(files);
          await change((state, row) => {
            row.files = files;
            const current = row.tools.find((t) => t.callId === tool.callId)!;
            current.status = 'completed';
            current.output = result.output;
            current.result = { isError: result.isError };
            if (!result.isError && tool.name === 'mark_final_result') {
              const inputPath = z.string().parse(tool.arguments.path);
              const path = pathInWorkspace(
                inputPath.startsWith('/') ? inputPath : `work/${inputPath}`,
              );
              if (
                !path.startsWith('/workspace/work/') ||
                !row.files.some((file) => file.path === path)
              )
                fail('작업 폴더의 결과 파일을 지정하십시오.');
              const title = z.string().min(1).max(200).parse(tool.arguments.title);
              row.artifacts = [
                { path, title },
                ...row.artifacts.filter((file) => file.path !== path),
              ];
            }
            if (!result.isError && tool.name === 'register_skill') {
              const inputDirectory = z.string().parse(tool.arguments.directory);
              const directory = pathInWorkspace(
                inputDirectory.startsWith('/') ? inputDirectory : `work/${inputDirectory}`,
              );
              const key = `${id}:${tool.callId}`;
              const registered =
                state.registrations[key] ??
                saveSkill(state, row.ownerId, {
                  files: result.files
                    .filter((file) => file.path.startsWith(`${directory}/`))
                    .map((file) => ({
                      path: file.path.slice(directory.length + 1),
                      data: file.data,
                    })),
                }).id;
              state.registrations[key] = registered;
              current.output = JSON.stringify({ id: registered });
              emit(state, id, { type: 'skills.changed', data: {} });
            }
            emit(state, id, { type: 'tool.completed', data: { callId: tool.callId } });
            emit(state, id, { type: 'files.changed', data: {} });
          });
        }
        await change((state, row) => {
          const current = row.tools.find((t) => t.callId === tool.callId)!;
          if (!row.wire.some((message) => message.tool_call_id === tool.callId)) {
            row.wire.push({ role: 'tool', tool_call_id: tool.callId, content: current.output });
            row.messages.push({
              id: `${row.messages.length + 1}:tool`,
              role: 'tool',
              toolName: current.name,
              text: current.output,
              isError: !!(current.result as { isError?: boolean } | undefined)?.isError,
            });
          }
          emit(state, id, { type: 'conversation.changed', data: { messages: row.messages } });
        });
      };
      const previous = session(await this.store.read(), id).wire;
      const unresolved = previous
        .filter((message) => message.tool_calls)
        .flatMap((message) => message.tool_calls!)
        .filter((call) => !previous.some((message) => message.tool_call_id === call.id));
      for (const call of unresolved) await execute(call);
      for (let turn = 0; turn < 50; turn++) {
        const wire = session(await this.store.read(), id).wire;
        const turn =
          settings.provider === 'terminal'
            ? terminalTurn
            : settings.provider === 'demo'
              ? demoTurn
              : settings.provider === 'local'
                ? localModelTurn.bind(null, settings.localModel ?? defaultLocalModel)
                : modelTurn.bind(null, settings);
        const answer = await turn(
          [
            {
              role: 'system',
              content:
                'You are a workspace assistant. Use /workspace/work for all writes. /workspace/common, /workspace/project and /workspace/skills are read-only references. Use tools to inspect and create files. Register final results with mark_final_result. Network access is restricted to user-approved HTTP/HTTPS origins and browser CORS. Never claim an execution succeeded without tool output. ' +
                (settings.sandbox === 'wasm'
                  ? 'The selected sandbox is Linux WASM.'
                  : 'The selected sandbox is almostnode: JavaScript files through node and a virtual shell only. Do not use Python or native executables. If a command is unsupported, report the error or use supported JavaScript and file tools. Do not switch to or suggest selecting WASM.'),
            },
            ...wire,
          ],
          signal,
          async (text) => {
            await change((state, row) => {
              const message = row.messages.find((message) => message.id === 'streaming');
              if (message) message.text = text;
              else if (text) row.messages.push({ id: 'streaming', role: 'assistant', text });
              emit(state, id, { type: 'conversation.changed', data: { messages: row.messages } });
            });
          },
        );
        await change((state, row) => {
          row.messages = row.messages.filter((message) => message.id !== 'streaming');
          row.wire.push(answer);
          if (answer.content)
            row.messages.push({
              id: `${row.messages.length + 1}:assistant`,
              role: 'assistant',
              text: answer.content,
            });
          emit(state, id, { type: 'conversation.changed', data: { messages: row.messages } });
        });
        if (!answer.tool_calls?.length) {
          await change((state, row) => {
            row.requests.find((r) => r.id === requestId)!.status = 'completed';
            status(state, id, 'idle');
          });
          return;
        }
        for (const call of answer.tool_calls) await execute(call);
      }
      throw new Error(
        '한 요청의 모델 호출 한도 50회에 도달했습니다. 작업을 확인한 뒤 재개하십시오.',
      );
    } catch (error) {
      await this.store
        .change((state) => {
          const row = state.sessions[id];
          if (!row || row.summary.status === 'deleting') return;
          row.requests.find((r) => r.id === requestId)!.status = signal.aborted
            ? 'interrupted'
            : 'failed';
          for (const tool of row.tools) if (tool.status === 'running') tool.status = 'interrupted';
          status(
            state,
            id,
            row.tools.some((t) => t.status === 'interrupted')
              ? 'interrupted'
              : signal.aborted
                ? 'paused'
                : 'error',
          );
          if (!signal.aborted)
            emit(state, id, {
              type: 'error',
              data: {
                message: error instanceof Error ? error.message : '프리뷰 실행에 실패했습니다.',
              },
            });
        }, generation)
        .catch(() => undefined);
    } finally {
      signal.removeEventListener('abort', closeOnAbort);
      const held = this.containers.get(id);
      if (held) held.timer = setTimeout(() => this.close(id), idleMs);
    }
  }
}
