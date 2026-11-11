import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { createRequire } from 'node:module';
import nextEnv from '@next/env';

const { loadEnvConfig } = nextEnv;
const require = createRequire(import.meta.url);
const directory = fileURLToPath(new URL('../', import.meta.url));
loadEnvConfig(directory, false);
if (process.env.NEXT_PUBLIC_PREVIEW_MODE === 'true') {
  // WASM is optional; only validate its assets when they have been prepared.
  if (existsSync(join(directory, 'public', 'preview-runtime', 'manifest.json'))) {
    const preparation = spawnSync(
      process.execPath,
      [
        fileURLToPath(new URL('../../../packages/preview/scripts/prepare.mjs', import.meta.url)),
        '--web',
      ],
      { stdio: 'inherit', cwd: directory },
    );
    if (preparation.status !== 0) process.exit(preparation.status ?? 1);
  }
}
const result = spawnSync(process.execPath, [require.resolve('next/dist/bin/next'), 'build'], {
  cwd: directory,
  stdio: 'inherit',
  env: process.env,
});
if (result.status === 0 && process.env.NEXT_PUBLIC_PREVIEW_MODE === 'true') {
  // onnxruntime-web's WASM (~26 MiB) exceeds Cloudflare Pages' 25 MiB per-file limit.
  // transformers.js loads it from jsDelivr at runtime, so the bundled copy is unused.
  const media = join(directory, 'out', '_next', 'static', 'media');
  if (existsSync(media)) {
    for (const file of readdirSync(media)) {
      if (/^ort-wasm-.*\.wasm$/.test(file)) rmSync(join(media, file));
    }
  }
}
process.exit(result.status ?? 1);
