import { z } from 'zod';
import { reportDownload } from './downloads.ts';

let downloading: Promise<void> | undefined;
/** Fetches every container asset once so that the Service Worker caches it. */
export function downloadRuntime() {
  downloading ??= (async () => {
    const manifest = await fetch('/preview-runtime/manifest.json');
    if (!manifest.ok)
      throw new Error('WASM 실행 파일이 없습니다. 이미지 변환 절차를 완료하십시오.');
    const { files } = z
      .object({ files: z.record(z.string(), z.string()) })
      .parse(await manifest.json());
    const sizes = new Map<string, { loaded: number; total: number }>();
    let publishAt = 0;
    const publish = () => {
      if (Date.now() - publishAt < 200) return;
      publishAt = Date.now();
      let loaded = 0;
      let total = 0;
      for (const size of sizes.values()) {
        loaded += size.loaded;
        total += Math.max(size.total, size.loaded);
      }
      reportDownload({ kind: 'runtime', status: 'progress', loaded, total });
    };
    const responses = await Promise.all(
      Object.keys(files).map(async (name) => {
        const response = await fetch(`/preview-runtime/${name}`);
        if (!response.ok || !response.body)
          throw new Error(`WASM 실행 파일을 내려받지 못했습니다: ${name}`);
        const encoded = response.headers.has('Content-Encoding');
        const length = Number(response.headers.get('Content-Length'));
        sizes.set(name, { loaded: 0, total: encoded ? 0 : length || 0 });
        return [name, response.body] as const;
      }),
    );
    await Promise.all(
      responses.map(async ([name, body]) => {
        const size = sizes.get(name)!;
        const reader = body.getReader();
        for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
          size.loaded += chunk.value.byteLength;
          publish();
        }
      }),
    );
    reportDownload({ kind: 'runtime', status: 'done' });
  })().catch((error: unknown) => {
    downloading = undefined;
    const message = error instanceof Error ? error.message : String(error);
    reportDownload({ kind: 'runtime', status: 'error', message });
    throw error;
  });
  return downloading;
}
