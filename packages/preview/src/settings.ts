import { z } from 'zod';
import { PreviewStore, defaultActor, initialState } from './store.ts';
import type { ModelSettings, PreviewActor } from './types.ts';
import { defaultLocalModel, localModels, type LocalModelName } from './local-models.ts';
import { isPreviewWorker } from './worker-identity.ts';

export type { ModelSettings, PreviewActor } from './types.ts';
export type { LocalModelName } from './local-models.ts';
export { loadLocalModel } from './local-model.ts';
export { downloadRuntime } from './assets.ts';
export const previewCachePrefix = 'workspace-preview-wasm:';
export function origin(value: string) {
  const url = new URL(value);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.hostname.includes('*') ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== '/'
  )
    throw new Error('프로토콜·호스트·포트만 입력하십시오.');
  return url.origin;
}
export async function loadSettings(actor: PreviewActor = defaultActor) {
  return (await new PreviewStore(actor).read()).settings;
}
export async function saveSettings(value: ModelSettings, actor: PreviewActor = defaultActor) {
  const parsed = z
    .object({
      provider: z.enum(['local', 'server', 'terminal', 'demo']),
      sandbox: z.enum(['almostnode', 'wasm']).default('almostnode'),
      localModel: z
        .enum(Object.keys(localModels) as [LocalModelName, ...LocalModelName[]])
        .default(defaultLocalModel),
      baseUrl: z.string().max(2048),
      model: z.string().trim().max(200),
      apiKey: z.string().max(10000),
      allowedOrigins: z.array(z.string()).max(100),
    })
    .parse(value);
  if (parsed.provider === 'server') {
    const url = URL.parse(parsed.baseUrl);
    if (
      !url ||
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      throw new Error('모델 서버의 HTTP/HTTPS 기본 주소를 입력하십시오.');
    if (!parsed.model) throw new Error('모델 ID를 입력하십시오.');
    parsed.baseUrl = url.href.replace(/\/$/, '');
  }
  parsed.allowedOrigins = [...new Set(parsed.allowedOrigins.map(origin))];
  await new PreviewStore(actor).change((state) => {
    state.settings = parsed;
  });
}
export async function resetPreview(actor: PreviewActor = defaultActor) {
  const store = new PreviewStore(actor);
  const channel = new BroadcastChannel(store.scope);
  channel.postMessage({ type: 'reset' });
  window.dispatchEvent(new CustomEvent('workspace-preview-reset'));
  await store.lock('reset', async () => {
    await store.change((state) => Object.assign(state, initialState()));
    const registration = await navigator.serviceWorker.getRegistration('/');
    const worker = registration?.active;
    if (worker && isPreviewWorker(worker.scriptURL, location.origin)) {
      await new Promise<void>((resolve, reject) => {
        const messages = new MessageChannel();
        const timer = setTimeout(() => {
          messages.port1.close();
          reject(
            new Error('캐시 초기화 응답을 받지 못했습니다. 화면을 다시 불러온 뒤 초기화하십시오.'),
          );
        }, 10_000);
        messages.port1.onmessage = () => {
          clearTimeout(timer);
          messages.port1.close();
          resolve();
        };
        worker.postMessage({ type: 'preview-purge-assets' }, [messages.port2]);
      });
    }
    if ('caches' in globalThis) {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith(previewCachePrefix))
          .map((name) => caches.delete(name)),
      );
    }
    if (registration && isPreviewWorker(registration.active?.scriptURL, location.origin))
      await registration.unregister();
  });
  channel.postMessage({ type: 'reload' });
  channel.close();
  window.location.replace('/');
}
