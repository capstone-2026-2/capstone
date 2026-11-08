import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { join } from 'node:path';
import { Connection, RemoteExecutionEnv } from '@earendil-works/pi-env';
import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { getOrThrow } from '@earendil-works/pi-durable/env';
import { z } from 'zod';
import type { Config } from '@workspace/contracts/config';
import type { FileEntry } from '@workspace/contracts';
import { AppError } from '@workspace/contracts/errors';
import { workspacePath } from './paths.js';

const executeFile = promisify(execFile);
export interface SandboxSession {
  id: string;
  sandboxName: string;
  sandboxId: string | null;
}
const metadata = z
  .object({
    id: z.string().min(1),
    name: z.string(),
    phase: z.union([z.string(), z.number()]).optional(),
    status: z
      .object({ phase: z.union([z.string(), z.number()]).optional() })
      .passthrough()
      .optional(),
  })
  .passthrough();
export class OpenShell {
  private connections = new Map<string, { env: RemoteExecutionEnv; connection: Connection }>();
  constructor(private config: Config) {}
  async cli(args: string[]) {
    const result = await executeFile(
      this.config.OPENSHELL_BIN,
      ['--gateway', 'workspace', ...args],
      { timeout: 180_000, maxBuffer: 4 * 1024 * 1024, env: { ...process.env, NO_COLOR: '1' } },
    );
    return result.stdout;
  }
  async initialize() {
    await mkdir(this.config.SANDBOX_STATE_DIR, { recursive: true });
    const listed = await executeFile(
      this.config.OPENSHELL_BIN,
      ['gateway', 'list', '--output', 'json'],
      { timeout: 30_000, maxBuffer: 1024 * 1024 },
    );
    const gateways = z
      .array(z.object({ name: z.string(), endpoint: z.string() }))
      .parse(JSON.parse(listed.stdout));
    const registered = gateways.find((gateway) => gateway.name === 'workspace');
    if (registered) {
      if (
        registered.endpoint.replace(/\/$/, '') !==
        this.config.OPENSHELL_GATEWAY_URL.replace(/\/$/, '')
      )
        throw new Error('Registered workspace gateway endpoint differs from OPENSHELL_GATEWAY_URL');
      return;
    }
    await executeFile(
      this.config.OPENSHELL_BIN,
      ['gateway', 'add', this.config.OPENSHELL_GATEWAY_URL, '--name', 'workspace', '--local'],
      { timeout: 30_000, maxBuffer: 1024 * 1024 },
    );
  }
  async inspect(name: string) {
    const raw: unknown = JSON.parse(await this.cli(['sandbox', 'get', name, '--output', 'json']));
    const wrapper = z.object({ sandbox: metadata }).safeParse(raw);
    return wrapper.success ? wrapper.data.sandbox : metadata.parse(raw);
  }
  async ensure(session: SandboxSession): Promise<string> {
    let current;
    try {
      current = await this.inspect(session.sandboxName);
    } catch (error) {
      if (session.sandboxId)
        throw new AppError(
          503,
          'sandbox_unavailable',
          '기존 샌드박스에 연결할 수 없습니다. Gateway와 보존 데이터를 확인하십시오.',
        );
      if (!(error instanceof Error) || !/not.?found|does not exist/i.test(String(error)))
        throw error;
      await this.cli([
        'sandbox',
        'create',
        '--name',
        session.sandboxName,
        '--from',
        this.config.OPENSHELL_SANDBOX_IMAGE,
        '--policy',
        this.config.OPENSHELL_POLICY_PATH,
        '--detach',
        '--',
        '/bin/sleep',
        'infinity',
      ]);
      current = await this.inspect(session.sandboxName);
    }
    if (session.sandboxId && current.id !== session.sandboxId)
      throw new AppError(
        409,
        'sandbox_identity_changed',
        '샌드박스 ID가 변경되었습니다. 기존 파일을 확인하십시오.',
      );
    const phase = String(current.status?.phase ?? current.phase ?? '').toLowerCase();
    if (phase === 'stopped' || phase === 'completed')
      await this.cli(['sandbox', 'start', session.sandboxName]);
    return current.id;
  }
  async environment(session: SandboxSession, agent = false): Promise<RemoteExecutionEnv> {
    const connectionId = `${session.id}${agent ? ':agent' : ''}`;
    const cached = this.connections.get(connectionId);
    if (cached) return cached.env;
    const configText = await this.cli(['sandbox', 'ssh-config', session.sandboxName]);
    const host = /^Host\s+(\S+)\s*$/m.exec(configText)?.[1];
    if (!host || !/^[a-zA-Z0-9.-]+$/.test(host))
      throw new Error('Invalid OpenShell SSH configuration');
    const path = join(this.config.SANDBOX_STATE_DIR, `${session.id}.ssh`);
    await writeFile(path, configText, { mode: 0o600 });
    const connection = new Connection({
      command: [
        'ssh',
        '-T',
        '-F',
        path,
        '-o',
        'BatchMode=yes',
        '-o',
        'StrictHostKeyChecking=accept-new',
        '-o',
        `UserKnownHostsFile=${join(this.config.SANDBOX_STATE_DIR, `${session.id}.known_hosts`)}`,
        '-o',
        'ForwardAgent=no',
        '-o',
        'ClearAllForwardings=yes',
        host,
        ...(agent ? ['python3', '-I', '/usr/local/lib/workspace-agent.py'] : ['/usr/local/bin/pi-env']),
      ],
    });
    const env = new RemoteExecutionEnv({
      connection,
      id: `openshell:${session.sandboxId ?? session.id}`,
      cwd: agent ? '/workspace/work' : '/workspace',
      shellPath: '/bin/bash',
    });
    this.connections.set(connectionId, { env, connection });
    return env;
  }
  async deleteSession(session: SandboxSession): Promise<void> {
    const inspect = async () => {
      try {
        return await this.inspect(session.sandboxName);
      } catch (error) {
        if (error instanceof Error && /\bsandbox not found\b/i.test(String(error))) return null;
        throw error;
      }
    };
    const current = await inspect();
    if (current && session.sandboxId && current.id !== session.sandboxId)
      throw new AppError(
        409,
        'sandbox_identity_changed',
        '샌드박스 ID가 다릅니다. 삭제할 환경을 확인하십시오.',
      );
    if (current) {
      await this.cli(['sandbox', 'delete', session.sandboxName]);
      const deadline = Date.now() + 60_000;
      while (await inspect()) {
        if (Date.now() >= deadline)
          throw new AppError(
            503,
            'sandbox_deletion_pending',
            '샌드박스 정리가 끝나지 않았습니다. 삭제를 다시 시도하십시오.',
          );
        await sleep(500);
      }
    }
    this.closeSession(session.id);
    await Promise.all([
      rm(join(this.config.SANDBOX_STATE_DIR, `${session.id}.ssh`), { force: true }),
      rm(join(this.config.SANDBOX_STATE_DIR, `${session.id}.known_hosts`), { force: true }),
    ]);
  }
  async list(session: SandboxSession, path: string): Promise<FileEntry[]> {
    const env = await this.environment(session);
    const output = await this.fileOperation(env, ['list', workspacePath(path)], 4 * 1024 * 1024);
    return z
      .object({
        entries: z.array(
          z.object({
            name: z.string(),
            path: z.string(),
            kind: z.enum(['file', 'directory', 'symlink']),
            size: z.number(),
            mtimeMs: z.number(),
          }),
        ),
      })
      .parse(JSON.parse(output)).entries;
  }
  private async fileOperation(
    env: RemoteExecutionEnv,
    args: string[],
    outputLimit: number,
  ): Promise<string> {
    let output = '';
    const result = getOrThrow(
      await env.exec(
        ['python3', '/usr/local/lib/workspace-files.py', ...args],
        {
          timeout: 30,
          onOutput: (text, _context, info) => {
            if (info.stream === 'stdout') {
              if (output.length + text.length > outputLimit)
                throw new Error('File response exceeds the size limit');
              output += text;
            }
          },
        },
        BACKGROUND_CONTEXT,
      ),
    );
    if (result.exitCode !== 0)
      throw new AppError(
        400,
        'file_operation_failed',
        '파일 경로, 크기 제한과 같은 이름의 파일을 확인하십시오. 심볼릭 링크는 지원하지 않습니다.',
      );
    return output;
  }
  async read(session: SandboxSession, path: string, limit: number): Promise<Buffer> {
    const env = await this.environment(session);
    const output = await this.fileOperation(
      env,
      ['read', workspacePath(path), String(limit)],
      Math.ceil((limit * 4) / 3) + 100,
    );
    return Buffer.from(z.object({ data: z.string() }).parse(JSON.parse(output)).data, 'base64');
  }
  async upload(session: SandboxSession, directory: string, filename: string, data: Buffer) {
    if (!filename || filename === '.' || filename === '..' || /[/\\\0]/.test(filename))
      throw new AppError(400, 'invalid_filename', '파일 이름을 확인하십시오.');
    const target = workspacePath(`${workspacePath(directory)}/${filename}`);
    if (!target.startsWith('/workspace/work/'))
      throw new AppError(403, 'read_only_library', '작업 폴더에 업로드하십시오. 자료 원본은 자료 관리에서 추가합니다.');
    return this.transfer(session, target, data, 'upload');
  }
  async prepareLibrary(session: SandboxSession) {
    await this.fileOperation(await this.environment(session), ['prepare-library', '/workspace'], 1024);
  }
  async removeLibraryFile(session: SandboxSession, path: string) {
    await this.fileOperation(await this.environment(session), ['remove-library', workspacePath(path)], 1024);
  }
  async installLibraryFile(session: SandboxSession, path: string, data: Buffer) {
    await this.transfer(session, workspacePath(path), data, 'install-library');
  }
  async installSkillFile(session: SandboxSession, path: string, data: Buffer) {
    const target = workspacePath(path);
    if (!target.startsWith('/workspace/skills/'))
      throw new AppError(400, 'invalid_skill_path', '스킬 설치 경로를 확인하십시오.');
    await this.transfer(session, target, data, 'install-skill');
  }
  private async transfer(session: SandboxSession, target: string, data: Buffer, operation: string) {
    const env = await this.environment(session);
    const temp = getOrThrow(await env.createTempFile({ prefix: 'upload-' }, BACKGROUND_CONTEXT));
    try {
      for (let offset = 0; offset < data.length; offset += 256 * 1024)
        getOrThrow(
          await env.appendFile(
            temp,
            data.subarray(offset, offset + 256 * 1024),
            BACKGROUND_CONTEXT,
          ),
        );
      await this.fileOperation(
        env,
        [operation, target, temp, String(this.config.UPLOAD_MAX_BYTES)],
        1024,
      );
    } finally {
      getOrThrow(await env.remove(temp, { force: true }, BACKGROUND_CONTEXT));
    }
  }
  closeSession(id: string) {
    this.connections.get(`${id}:agent`)?.connection.close();
    this.connections.delete(`${id}:agent`);
    this.connections.get(id)?.connection.close();
    this.connections.delete(id);
  }
  close() {
    for (const id of this.connections.keys()) this.closeSession(id);
  }
}
