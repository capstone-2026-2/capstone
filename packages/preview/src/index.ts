import { createTRPCClient, localLink, type TRPCClient } from '@trpc/client';
import type { AppRouter } from '@workspace/api/router';
import { previewRouter } from './router.ts';
import { PreviewRuntime } from './runtime.ts';
import { PreviewStore, defaultActor } from './store.ts';
import type { PreviewActor } from './types.ts';
import type { TRPCLink } from '@trpc/client';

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
      if (event.data?.type === 'preview-context-request')
        navigator.serviceWorker.controller?.postMessage({ type: 'preview-context', actor });
    });
    const registration = await navigator.serviceWorker.register('/preview-sw.js', {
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
    if (!navigator.serviceWorker.controller)
      await new Promise<void>((resolve) => {
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), {
          once: true,
        });
        if (navigator.serviceWorker.controller) resolve();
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
export function createPreviewLink(
  actor: Readonly<PreviewActor> = defaultActor,
): TRPCLink<typeof previewRouter> {
  const store = new PreviewStore(actor);
  const runtime = new PreviewRuntime(store);
  return localLink({
    router: previewRouter,
    createContext: async () => {
      await initializeFiles(actor);
      return { store, runtime };
    },
    onError: () => undefined,
  });
}
