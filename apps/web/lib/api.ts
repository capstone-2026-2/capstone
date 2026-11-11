import { createTRPCClient, httpBatchLink, httpSubscriptionLink, splitLink } from '@trpc/client';
import type { inferRouterOutputs } from '@trpc/server';
import type { AppRouter } from '@workspace/api/router';
import { observable } from '@trpc/server/observable';
import { TRPCClientError, type TRPCLink } from '@trpc/client';
import { loadPreview } from '@/lib/preview';
import { isPreviewWorker } from '@workspace/preview/worker-identity';
export const previewMode = process.env.NEXT_PUBLIC_PREVIEW_MODE === 'true';
const previewLink: TRPCLink<AppRouter> =
  (runtime) =>
  ({ op, next }) =>
    observable((observer) => {
      let dispose: (() => void) | undefined;
      let cancelled = false;
      void (previewTransport ??= loadPreview().then(({ createPreviewLink }) =>
        createPreviewLink(),
      ))
        .then((link) => {
          if (cancelled) return;
          const subscription = link(runtime)({ op, next }).subscribe(observer);
          dispose = () => subscription.unsubscribe();
        })
        .catch((error) => observer.error(TRPCClientError.from(error)));
      return () => {
        cancelled = true;
        dispose?.();
      };
    });
let previewTransport: Promise<TRPCLink<AppRouter>> | undefined;
let normalReady: Promise<void> | undefined;
async function prepareNormalMode() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration('/');
  if (registration && isPreviewWorker(registration.active?.scriptURL, window.location.origin)) {
    await registration.unregister();
    if (isPreviewWorker(navigator.serviceWorker.controller?.scriptURL, window.location.origin)) {
      window.location.reload();
      await new Promise<void>(() => undefined);
    }
  }
}
export type ApiOutputs = inferRouterOutputs<AppRouter>;
export type SessionSnapshot = ApiOutputs['sessions']['snapshot'];
export const api = createTRPCClient<AppRouter>({
  links: [
    ...(previewMode
      ? [previewLink]
      : [
          splitLink({
            condition: (op) => op.type === 'subscription',
            true: httpSubscriptionLink({ url: '/api/trpc' }),
            false: httpBatchLink({
              url: '/api/trpc',
              fetch: async (url, options) => {
                await (normalReady ??= prepareNormalMode());
                return fetch(url, options);
              },
            }),
          }),
        ]),
  ],
});
export function fileUrl(sessionId: string, path: string, download = false) {
  const query = new URLSearchParams({ path, ...(download ? { download: '1' } : {}) });
  return `/api/sessions/${encodeURIComponent(sessionId)}/files/content?${query}`;
}
