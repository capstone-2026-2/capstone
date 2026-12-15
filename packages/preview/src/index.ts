import { createTRPCClient, localLink, type TRPCClient } from '@trpc/client';
import type { AppRouter } from '@workspace/api/router';
import { previewRouter } from './router.ts';
import { PreviewRuntime } from './runtime.ts';
import { PreviewStore, defaultActor } from './store.ts';
import type { PreviewActor } from './types.ts';
import type { TRPCLink } from '@trpc/client';
import { fileResponse } from './files.ts';
import serviceWorkerUrl from './service-worker.ts?url';
import { previewAuth as accounts } from './auth.ts';

export type { PreviewAccount } from './auth.ts';
export { previewAdmin } from './store.ts';

const fileContexts = new Map<string, Promise<void>>();
let boundActor: string | undefined;
function initializeFiles(actor: Readonly<PreviewActor>) {
  const key = JSON.stringify(actor);
  if (boundActor && boundActor !== key)
    throw new Error('사용자나 워크스페이스를 바꾸려면 페이지를 다시 불러오십시오.');
  boundActor = key;
  let ready = fileContexts.get(key);
  if (ready) return ready;
  ready = (async () => {
    if (!('serviceWorker' in navigator))
      throw new Error('프리뷰 파일 접근에는 HTTPS와 Service Worker 지원이 필요합니다.');
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.source !== navigator.serviceWorker.controller) return;
      if (event.data?.type === 'preview-context-request')
        navigator.serviceWorker.controller?.postMessage({ type: 'preview-context', actor });
      if (event.data?.type === 'preview-file-request' && event.ports[0]) {
        const port = event.ports[0];
        void (async () => {
          try {
            const url = new URL(event.data.url);
            if (url.origin !== location.origin) throw new Error('잘못된 파일 출처입니다.');
            const response = await fileResponse(
              new Request(url, {
                method: event.data.method,
                headers: event.data.headers,
                body: event.data.body,
              }),
              actor,
            );
            const body = await response.arrayBuffer();
            const headers: [string, string][] = [];
            response.headers.forEach((value, key) => headers.push([key, value]));
            port.postMessage({ status: response.status, headers, body }, [body]);
          } catch {
            port.postMessage({
              status: 500,
              headers: [],
              body: '파일 요청을 처리하지 못했습니다.',
            });
          } finally {
            port.close();
          }
        })();
      }
    });
    const registration = await navigator.serviceWorker.register(serviceWorkerUrl, {
      scope: '/',
      updateViaCache: 'none',
    });
    const installing = registration.installing ?? registration.waiting;
    if (installing && installing.state !== 'activated')
      await new Promise<void>((resolve, reject) => {
        installing.addEventListener('statechange', () => {
          if (installing.state === 'activated') resolve();
          if (installing.state === 'redundant')
            reject(new Error('프리뷰 실행기를 갱신하지 못했습니다. 다시 불러오십시오.'));
        });
        if (installing.state === 'activated') resolve();
      });
    await navigator.serviceWorker.ready;
    const scriptURL = new URL(serviceWorkerUrl, location.href).href;
    if (navigator.serviceWorker.controller?.scriptURL !== scriptURL)
      await new Promise<void>((resolve) => {
        const changed = () => {
          if (navigator.serviceWorker.controller?.scriptURL !== scriptURL) return;
          navigator.serviceWorker.removeEventListener('controllerchange', changed);
          resolve();
        };
        navigator.serviceWorker.addEventListener('controllerchange', changed);
        changed();
      });
    navigator.serviceWorker.controller?.postMessage({ type: 'preview-context', actor });
  })();
  fileContexts.set(key, ready);
  return ready;
}
export function createPreviewClient(
  actor: Readonly<PreviewActor> = defaultActor,
): TRPCClient<AppRouter> {
  return createTRPCClient<typeof previewRouter>({ links: [createPreviewLink(actor)] });
}
let shared: { store: PreviewStore; runtime: PreviewRuntime } | undefined;
/** One in-memory store acts as the server for every preview account in this tab. */
function sharedContext(actor: Readonly<PreviewActor>) {
  if (!shared || shared.store.actor.userId !== actor.userId) {
    const store = new PreviewStore(actor);
    shared = { store, runtime: new PreviewRuntime(store) };
  }
  return shared;
}
export const previewAuth = () => accounts(sharedContext(defaultActor).store);
export function createPreviewLink(
  actor: Readonly<PreviewActor> = defaultActor,
): TRPCLink<typeof previewRouter> {
  const { store, runtime } = sharedContext(actor);
  return localLink({
    router: previewRouter,
    createContext: async () => {
      await initializeFiles(actor);
      return { store, runtime };
    },
    onError: () => undefined,
  });
}
