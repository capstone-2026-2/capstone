import { openpty } from 'xterm-pty';
import init from './out.js';
import { networkFetch } from '../src/network.js';

interface Filesystem {
  mkdir(path: string, mode?: number): void;
  analyzePath(path: string): { exists: boolean };
  writeFile(path: string, data: string | Uint8Array): void;
  readFile(path: string, options: { encoding: 'utf8' }): string;
  unlink(path: string): void;
  rename(from: string, to: string): void;
}
interface EmscriptenModule {
  printErr?: (text: string) => void;
  FS: Filesystem;
  pty: ReturnType<typeof openpty>['slave'];
  preRun: ((module: EmscriptenModule) => void)[];
  mainScriptUrlOrBlob: string;
  locateFile: (name: string) => string;
  websocket?: { url: string };
  TTY: {
    stream_ops: {
      poll: (
        _stream: unknown,
        _timeout: unknown,
        notify: { registerCleanupFunc(cb: () => void): void } | null,
      ) => number;
    };
  };
}
declare const Module: EmscriptenModule;
declare const Stack: {
  Start(
    address: string,
    worker: string,
    image: string,
    ready: (certificate: Uint8Array) => void,
  ): void;
};
const nativeFetch = globalThis.fetch.bind(globalThis);
declare const __PREVIEW_ASSET_VERSION__: string;
declare const __PREVIEW_PARTS__: Record<string, string[]>;
let allowed = new Set<string>();
let ready = false;
let active = false;
let channel = '';
const workers = new Set<Worker>();
const NativeWorker = globalThis.Worker;
globalThis.Worker = class extends NativeWorker {
  constructor(url: string | URL, options?: WorkerOptions) {
    super(url, options);
    workers.add(this);
  }
};
const scope = globalThis as typeof globalThis & { previewNetworkFetch: typeof fetch };
scope.previewNetworkFetch = networkFetch([], nativeFetch);
globalThis.fetch = async (input, options) => {
  const url = new URL(input instanceof Request ? input.url : String(input), location.href);
  if (url.origin !== location.origin || !url.pathname.startsWith('/preview-runtime/'))
    throw new Error('실행 자산 경로를 확인하십시오.');
  const parts = __PREVIEW_PARTS__[url.pathname.slice('/preview-runtime/'.length)];
  if (!parts) return asset(url, options);
  const responses = await Promise.all(parts.map((part) => asset(new URL(part, url), options)));
  const type = url.pathname.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream';
  return new Response(new Blob(await Promise.all(responses.map((part) => part.blob())), { type }));
};
/** Returns one runtime asset from the versioned cache, or downloads and caches it. */
async function asset(url: URL, options?: RequestInit) {
  const cache = await caches.open(`workspace-preview-wasm:${__PREVIEW_ASSET_VERSION__}`);
  const cached = await cache.match(url);
  if (cached) return cached;
  const response = await nativeFetch(url, { ...options, cache: 'no-store' });
  if (!response.ok) throw new Error('WASM 실행 파일이 없습니다. 이미지 변환 절차를 완료하십시오.');
  await cache.put(url, response.clone());
  return response;
}
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
async function exists(path: string) {
  try {
    return Module.FS.readFile(path, { encoding: 'utf8' });
  } catch {
    return undefined;
  }
}
async function boot(value: { allowedOrigins: string[]; files: unknown }) {
  if (!crossOriginIsolated) throw new Error('COOP·COEP 응답 헤더가 필요합니다.');
  allowed = new Set(value.allowedOrigins);
  scope.previewNetworkFetch = networkFetch(value.allowedOrigins, nativeFetch);
  const { master, slave } = openpty();
  let bootOutput = '';
  const report = (text: string) => {
    bootOutput = (bootOutput + text).slice(-4096);
    parent.postMessage({ channel, id: 'boot-progress', output: bootOutput }, location.origin);
  };
  master.onWrite(([data, callback]: [Uint8Array, () => void]) => {
    report(new TextDecoder().decode(data));
    callback();
  });
  Module.printErr = (text) => report(text + '\n');
  Module.pty = slave;
  Module.mainScriptUrlOrBlob = new URL('./out.js', location.href).href;
  Module.locateFile = (name) => new URL(name, location.href).href;
  const readable = new Set<() => void>();
  slave.onReadable(() => {
    for (const notify of readable) notify();
    readable.clear();
  });
  let info = `t:${Math.round(Date.now() / 1000)}\nm: exchange\n`;
  if (allowed.size) {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = './stack.js';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('네트워크 실행 파일이 없습니다.'));
      document.head.append(script);
    });
    const address = 'http://localhost:9999/';
    Module.websocket = { url: address };
    const cert = await new Promise<Uint8Array>((resolve) =>
      Stack.Start(
        address,
        new URL('./stack-worker.js', location.href).href,
        new URL('./c2w-net-proxy.wasm.gzip', location.href).href,
        resolve,
      ),
    );
    info +=
      'n:02:00:00:00:00:01\nm: .wasmenv\nenv: SSL_CERT_FILE=/.wasmenv/proxy.crt\nenv: NODE_EXTRA_CA_CERTS=/.wasmenv/proxy.crt\nenv: NODE_USE_ENV_PROXY=1\nenv: https_proxy=http://192.168.127.253:80\nenv: http_proxy=http://192.168.127.253:80\nenv: HTTPS_PROXY=http://192.168.127.253:80\nenv: HTTP_PROXY=http://192.168.127.253:80\n';
    Module.preRun.push((module) => {
      module.FS.mkdir('/.wasmenv');
      module.FS.writeFile('/.wasmenv/proxy.crt', cert);
    });
  }
  Module.preRun.push((module) => {
    module.FS.mkdir('/exchange', 0o700);
    if (!module.FS.analyzePath('/pack').exists) module.FS.mkdir('/pack');
    module.FS.writeFile('/pack/info', info);
    module.FS.writeFile('/exchange/initial.json', JSON.stringify(value.files));
    module.FS.writeFile('/exchange/ready', '');
    module.FS.writeFile('/exchange/request.json', '');
    module.FS.writeFile('/exchange/response.json', '');
    module.TTY.stream_ops.poll = (_stream, _timeout, notify) => {
      if (slave.readable) return 1;
      if (notify) {
        const wake = () => undefined;
        readable.add(wake);
        notify.registerCleanupFunc(() => {
          readable.delete(wake);
        });
      }
      return 0;
    };
  });
  void init(Module).catch((error: unknown) => {
    parent.postMessage({ channel, id: 'boot', error: String(error) }, location.origin);
  });
  const start = Date.now();
  while (!(await exists('/exchange/ready'))) {
    if (Date.now() - start > 170_000) throw new Error('컨테이너 시작 시간이 초과되었습니다.');
    await sleep(100);
  }
  ready = true;
}
window.addEventListener('pagehide', () => {
  for (const worker of workers) worker.terminate();
});
window.addEventListener('message', (event: MessageEvent) => {
  if (
    event.source !== parent ||
    event.origin !== location.origin ||
    !event.data ||
    typeof event.data.channel !== 'string'
  )
    return;
  if (channel && event.data.channel !== channel) return;
  channel = event.data.channel;
  const { id, type, value } = event.data;
  if (active) {
    parent.postMessage(
      { channel, id, error: '컨테이너가 다른 명령을 실행 중입니다.' },
      location.origin,
    );
    return;
  }
  active = true;
  void (async () => {
    if (type === 'init') {
      if (ready) throw new Error('이미 시작한 컨테이너입니다.');
      await boot(value);
      return {};
    }
    if (!ready || type !== 'execute') throw new Error('컨테이너를 먼저 시작하십시오.');
    Module.FS.writeFile('/exchange/request.tmp', JSON.stringify({ id, ...value }));
    Module.FS.rename('/exchange/request.tmp', '/exchange/request.json');
    const start = Date.now();
    while (Date.now() - start < 310_000) {
      const response = await exists('/exchange/response.json');
      let parsed: { id?: unknown; error?: unknown } | undefined;
      try {
        parsed = response ? JSON.parse(response) : undefined;
      } catch {
        parsed = undefined;
      }
      if (parsed) {
        Module.FS.writeFile('/exchange/response.json', '');
        if (parsed.error) throw new Error(String(parsed.error));
        if (parsed.id !== id) throw new Error('컨테이너 응답 ID가 다릅니다.');
        return parsed;
      }
      await sleep(100);
    }
    throw new Error('명령 시간이 초과되었습니다. 실행 결과를 확인하십시오.');
  })()
    .then(
      (result) => parent.postMessage({ channel, id, result }, location.origin),
      (error: unknown) =>
        parent.postMessage(
          {
            channel,
            id,
            error: error instanceof Error ? error.message : '컨테이너 실행에 실패했습니다.',
          },
          location.origin,
        ),
    )
    .finally(() => {
      active = false;
    });
});
