import type { PreviewActor } from './types.ts';
import { z } from 'zod';
declare const __PREVIEW_ASSET_VERSION__: string;

interface WorkerEvent extends Event {
  waitUntil(promise: Promise<unknown>): void;
}
interface FetchEvent extends WorkerEvent {
  request: Request;
  clientId: string;
  respondWith(response: Promise<Response>): void;
}
interface WorkerClient {
  id: string;
  postMessage(data: unknown, transfer?: Transferable[]): void;
}
interface ContextEvent extends WorkerEvent {
  data: unknown;
  source: WorkerClient | null;
  ports: readonly MessagePort[];
}
const worker = globalThis as unknown as {
  addEventListener(type: 'install' | 'activate', handler: (event: WorkerEvent) => void): void;
  addEventListener(type: 'fetch', handler: (event: FetchEvent) => void): void;
  addEventListener(type: 'message', handler: (event: ContextEvent) => void): void;
  skipWaiting(): Promise<void>;
  clients: { claim(): Promise<void>; get(id: string): Promise<WorkerClient | undefined> };
  location: Location;
};
const contexts = new Map<string, PreviewActor>();
const pending = new Map<string, (actor: PreviewActor) => void>();
const contextPromises = new Map<string, Promise<PreviewActor>>();
let assetsPaused = false;
const assetAbort = new AbortController();
const assetRequests = new Set<Promise<unknown>>();
worker.addEventListener('message', (event) => {
  if (
    event.source?.id &&
    event.data &&
    typeof event.data === 'object' &&
    'type' in event.data &&
    event.data.type === 'preview-purge-assets'
  ) {
    assetsPaused = true;
    assetAbort.abort();
    event.waitUntil(
      Promise.allSettled([...assetRequests]).then(() => {
        event.ports[0]?.postMessage({ ok: true });
      }),
    );
    return;
  }
  const result = z
    .object({
      type: z.literal('preview-context'),
      actor: z.object({ userId: z.uuid(), workspaceId: z.uuid() }),
    })
    .safeParse(event.data);
  if (!result.success || !event.source?.id) return;
  contexts.set(event.source.id, result.data.actor);
  pending.get(event.source.id)?.(result.data.actor);
});
async function context(clientId: string): Promise<PreviewActor> {
  const known = contexts.get(clientId);
  if (known) return known;
  const waiting = contextPromises.get(clientId);
  if (waiting) return waiting;
  const client = await worker.clients.get(clientId);
  if (!client)
    throw new Error('프리뷰 사용자 문맥을 확인할 수 없습니다. 작업 화면에서 파일을 여십시오.');
  const promise = new Promise<PreviewActor>((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(clientId);
      reject(new Error('작업 화면을 다시 불러오십시오.'));
    }, 5000);
    pending.set(clientId, (actor) => {
      clearTimeout(timer);
      pending.delete(clientId);
      resolve(actor);
    });
    client.postMessage({ type: 'preview-context-request' });
  });
  contextPromises.set(clientId, promise);
  try {
    return await promise;
  } finally {
    contextPromises.delete(clientId);
  }
}
// The document owns the in-memory database. A Service Worker has a different
// lifetime and must never create an independent database or persist user files.
async function fileResponse(request: Request, clientId: string) {
  await context(clientId);
  const client = await worker.clients.get(clientId);
  if (!client) throw new Error('작업 화면을 다시 여십시오.');
  const body = request.method === 'GET' ? undefined : await request.arrayBuffer();
  return new Promise<Response>((resolve, reject) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => {
      channel.port1.close();
      reject(new Error('작업 화면이 파일 요청에 응답하지 않았습니다.'));
    }, 30_000);
    channel.port1.onmessage = ({ data }) => {
      clearTimeout(timer);
      channel.port1.close();
      resolve(new Response(data.body, { status: data.status, headers: data.headers }));
    };
    const headers: [string, string][] = [];
    request.headers.forEach((value, key) => headers.push([key, value]));
    client.postMessage(
      { type: 'preview-file-request', url: request.url, method: request.method, headers, body },
      [channel.port2],
    );
  });
}
function track(promise: Promise<unknown>) {
  assetRequests.add(promise);
  void promise.finally(() => assetRequests.delete(promise));
}
const cachePrefix = 'workspace-preview-wasm:';
const cacheName = `${cachePrefix}${__PREVIEW_ASSET_VERSION__}`;
const cacheMargin = 64 * 1024 * 1024;
let reserved = 0;
/** Reserves storage for a cache entry, or returns 0 if the origin quota has no room. */
async function reserve(response: Response) {
  const size = 2 * (Number(response.headers.get('Content-Length')) || 0) + cacheMargin;
  const { usage = 0, quota = 0 } = await navigator.storage.estimate();
  if (usage + reserved + size > quota) return 0;
  reserved += size;
  return size;
}
async function asset(event: FetchEvent) {
  if (assetsPaused) return new Response('Preview reset', { status: 503 });
  const cache = await caches.open(cacheName);
  const cached = await cache.match(event.request);
  if (cached) return cached;
  const response = await fetch(event.request, { cache: 'no-store', signal: assetAbort.signal });
  const size = response.ok ? await reserve(response) : 0;
  if (size) {
    const stored = cache
      .put(event.request, response.clone())
      .catch(() => undefined)
      .finally(() => (reserved -= size));
    track(stored);
    event.waitUntil(stored);
  }
  return response;
}
async function removeOldCaches() {
  const names = await caches.keys();
  await Promise.all(
    names
      .filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
      .map((name) => caches.delete(name)),
  );
}
worker.addEventListener('install', (event) => event.waitUntil(worker.skipWaiting()));
worker.addEventListener('activate', (event) =>
  event.waitUntil(Promise.all([worker.clients.claim(), removeOldCaches()])),
);
worker.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (
    url.origin === worker.location.origin &&
    url.pathname.startsWith('/preview-runtime/') &&
    event.request.method === 'GET'
  ) {
    const response = asset(event).catch(
      () => new Response('Preview asset unavailable', { status: 503 }),
    );
    track(response);
    event.respondWith(response);
    return;
  }
  if (
    url.origin === worker.location.origin &&
    /^\/api\/(sessions\/[^/]+\/files\/|library\/files\/)/.test(url.pathname)
  )
    event.respondWith(
      fileResponse(event.request, event.clientId).catch(() =>
        Response.json(
          { message: '프리뷰 사용자 문맥을 확인하지 못했습니다. 작업 화면을 다시 불러오십시오.' },
          { status: 403 },
        ),
      ),
    );
});
