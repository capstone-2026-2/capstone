import { z } from 'zod';
import type { StoredFile } from './types.ts';
import { pathInWorkspace } from './data.ts';
import { Buffer } from 'buffer';
import { updateContainer, type ContainerDiagnostic } from './diagnostics.ts';
import { downloadRuntime } from './assets.ts';
import { almostnodeDocument } from './iframe.ts';

const resultSchema = z.object({
  output: z.string().max(1_000_000),
  isError: z.boolean(),
  files: z.array(z.object({ path: z.string(), data: z.string(), mtimeMs: z.number() })).max(1024),
});
export type ContainerResult = z.infer<typeof resultSchema>;
const encode = (files: StoredFile[]) =>
  Promise.all(
    files.map(async (file) => ({
      ...file,
      data: Buffer.from(await file.data.arrayBuffer()).toString('base64'),
    })),
  );
export class PreviewContainer {
  private diagnostic: ContainerDiagnostic;
  private update(phase: string, error: string | null = null) {
    this.diagnostic.phase = phase;
    this.diagnostic.error = error ?? this.diagnostic.error;
    updateContainer(this.diagnostic);
  }
  private frame: HTMLIFrameElement;
  private channel = crypto.randomUUID();
  private waiters = new Map<
    string,
    {
      resolve: (value: unknown) => void;
      reject: (error: Error) => void;
      timer: ReturnType<typeof setTimeout>;
    }
  >();
  private ready: Promise<void>;
  private rejectReady?: (error: Error) => void;
  private disposed = false;
  private sandbox: 'almostnode' | 'wasm';
  private receive = (event: MessageEvent) => {
    if (
      event.origin !== (this.sandbox === 'almostnode' ? 'null' : location.origin) ||
      event.source !== this.frame.contentWindow ||
      event.data?.channel !== this.channel
    )
      return;
    if (event.data.id === 'boot-progress' && typeof event.data.output === 'string') {
      this.diagnostic.bootOutput = event.data.output.slice(-4096);
      updateContainer(this.diagnostic);
      return;
    }
    if (event.data.id === 'boot' && event.data.error) {
      const error = new Error(String(event.data.error));
      this.update('error', error.message);
      this.rejectReady?.(error);
      for (const pending of this.waiters.values()) {
        clearTimeout(pending.timer);
        pending.reject(error);
      }
      this.waiters.clear();
      return;
    }
    const pending = this.waiters.get(event.data.id);
    if (!pending) return;
    clearTimeout(pending.timer);
    this.waiters.delete(event.data.id);
    if (event.data.error) pending.reject(new Error(String(event.data.error)));
    else pending.resolve(event.data.result);
  };
  constructor(
    files: StoredFile[],
    allowedOrigins: string[],
    signal: AbortSignal,
    sessionId = 'diagnostic',
    sandbox: 'almostnode' | 'wasm' = 'almostnode',
  ) {
    this.sandbox = sandbox;
    this.diagnostic = {
      id: this.channel,
      sessionId,
      phase: 'loading',
      tool: null,
      updatedAt: new Date().toISOString(),
      error: null,
      bootOutput: '',
    };
    this.update('loading');
    if (sandbox === 'wasm' && (!crossOriginIsolated || typeof SharedArrayBuffer === 'undefined')) {
      const error = new Error(
        'WASM 실행에는 COOP: same-origin, COEP: require-corp 응답 헤더와 HTTPS가 필요합니다.',
      );
      this.update('error', error.message);
      throw error;
    }
    this.frame = document.createElement('iframe');
    this.frame.hidden = true;
    this.frame.title = '프리뷰 실행 환경';
    if (sandbox === 'wasm') this.frame.src = `/preview-runtime/index.html?instance=${this.channel}`;
    this.frame.setAttribute(
      'sandbox',
      sandbox === 'wasm' ? 'allow-scripts allow-same-origin' : 'allow-scripts',
    );
    window.addEventListener('message', this.receive);
    signal.addEventListener('abort', this.dispose, { once: true });
    this.ready = new Promise<void>((resolve, reject) => {
      this.rejectReady = reject;
      this.frame.onload = () => {
        void encode(files)
          .then((files) => {
            this.update('booting');
            return this.request('init', { files, allowedOrigins });
          })
          .then(() => {
            this.update('ready');
            resolve();
          }, reject);
      };
      this.frame.onerror = () =>
        reject(new Error('샌드박스 실행 파일을 불러오지 못했습니다. 실행 자산을 확인하십시오.'));
    });
    let timer: ReturnType<typeof setTimeout> | undefined;
    this.ready = this.ready
      .catch((error: unknown) => {
        this.update('error', error instanceof Error ? error.message : String(error));
        throw error;
      })
      .finally(() => clearTimeout(timer));
    void (
      sandbox === 'wasm' ? downloadRuntime() : almostnodeDocument(allowedOrigins, this.channel)
    ).then(
      (html) => {
        if (this.disposed) return;
        if (typeof html === 'string') this.frame.srcdoc = html;
        timer = setTimeout(
          () =>
            this.rejectReady?.(
              new Error(
                '실행 페이지 응답 시간이 초과되었습니다. iframe 허용 헤더와 실행 자산을 확인하십시오.',
              ),
            ),
          180_000,
        );
        document.body.append(this.frame);
      },
      (error: Error) => this.rejectReady?.(error),
    );
    if (signal.aborted) this.dispose();
  }
  private request(type: string, value: unknown): Promise<unknown> {
    if (this.disposed) return Promise.reject(new Error('컨테이너 실행을 중단했습니다.'));
    const id = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => {
          this.waiters.delete(id);
          reject(new Error('컨테이너 응답 시간이 초과되었습니다. 실행 결과를 확인하십시오.'));
        },
        type === 'init' ? 180_000 : 320_000,
      );
      this.waiters.set(id, { resolve, reject, timer });
      this.frame.contentWindow?.postMessage(
        { channel: this.channel, id, type, value },
        this.sandbox === 'almostnode' ? '*' : location.origin,
      );
    });
  }
  execute(name: string, args: Record<string, unknown>) {
    return this.send(name, async () => ({ name, args }));
  }
  /** Replaces the common, project and skills folders with the given files. */
  sync(files: StoredFile[]) {
    return this.send('sync', async () => ({ sync: await encode(files) }));
  }
  private async send(tool: string, value: () => Promise<unknown>) {
    this.diagnostic.tool = tool;
    await this.ready;
    this.update('executing');
    let result: ContainerResult;
    try {
      result = resultSchema.parse(await this.request('execute', await value()));
      this.update('ready');
    } catch (error) {
      this.update('error', error instanceof Error ? error.message : String(error));
      throw error;
    }
    let bytes = 0;
    for (const file of result.files) {
      file.path = pathInWorkspace(file.path);
      bytes += file.data.length;
      if (bytes > 96 * 1024 * 1024) throw new Error('작업 파일의 합계 크기가 제한을 초과했습니다.');
    }
    return result;
  }
  dispose = () => {
    this.update('disposed');
    this.disposed = true;
    this.rejectReady?.(new Error('컨테이너 실행을 중단했습니다.'));
    window.removeEventListener('message', this.receive);
    this.frame.remove();
    for (const pending of this.waiters.values()) {
      clearTimeout(pending.timer);
      pending.reject(new Error('컨테이너 실행을 중단했습니다.'));
    }
    this.waiters.clear();
  };
}
