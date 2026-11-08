import { build } from 'esbuild';
import { mkdir, writeFile, copyFile, readFile, readdir, stat, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath, URL } from 'node:url';
import { resolve, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { gzipSync, gunzipSync } from 'node:zlib';
import { parseArgs } from 'node:util';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const output = resolve(root, 'apps/web/public/preview-runtime');
const source = resolve(root, 'packages/preview');
const { values } = parseArgs({
  options: {
    web: { type: 'boolean' },
    convert: { type: 'boolean' },
    repack: { type: 'boolean' },
    check: { type: 'boolean' },
    builder: { type: 'string', default: 'docker' },
    socket: { type: 'string' },
  },
});
if ([values.web, values.convert, values.repack, values.check].filter(Boolean).length !== 1)
  throw new Error('Specify one of --web, --convert, --repack, --check.');
const builder = values.builder;
if (!['docker', 'podman'].includes(builder))
  throw new Error('Specify docker or podman for --builder.');
const mode = values.web
  ? '--web'
  : values.convert
    ? '--convert'
    : values.repack
      ? '--repack'
      : '--check';
const partSize = 20 * 1024 * 1024;
const splitNames = ['qemu-system-x86_64.wasm', 'qemu-system-x86_64.data'];
const containerSources = [
  'deploy/preview/Dockerfile',
  'deploy/preview/agent.py',
  'deploy/preview/Dockerfile.convert',
  'deploy/preview/convert.py',
  'deploy/preview/converter-builder.py',
];
const sourceHashes = {};
for (const name of [
  'packages/preview/runtime/index.html',
  'packages/preview/runtime/runner.ts',
  'packages/preview/src/network.ts',
  ...containerSources,
]) {
  sourceHashes[name] = createHash('sha256')
    .update(await readFile(resolve(root, name)))
    .digest('hex');
}
await mkdir(output, { recursive: true });
async function prepareWorker(version) {
  await build({
    entryPoints: [resolve(source, 'src/service-worker.ts')],
    bundle: true,
    platform: 'browser',
    format: 'iife',
    define: { __PREVIEW_ASSET_VERSION__: JSON.stringify(version) },
    outfile: resolve(root, 'apps/web/public/preview-sw.js'),
  });
}
if (mode === '--web') {
  const artifact = JSON.parse(await readFile(resolve(output, 'manifest.json'), 'utf8'));
  if (
    artifact.protocol !== 2 ||
    artifact.container2wasm !== 'v0.8.5' ||
    typeof artifact.version !== 'string'
  )
    throw new Error('Check the preview image manifest. Repack the assets with --repack.');
  for (const name of splitNames) {
    const parts = artifact.parts?.[name];
    if (artifact.files[name] || !parts?.length || parts.some((part) => !artifact.files[part]))
      throw new Error(`Check the preview asset chunk: ${name}`);
  }
  for (const [name, hash] of Object.entries(artifact.files)) {
    const data = await readFile(resolve(output, name));
    if (createHash('sha256').update(data).digest('hex') !== hash)
      throw new Error(`Preview asset hash mismatch: ${name}`);
  }
  if (Object.entries(sourceHashes).some(([name, hash]) => artifact.sourceHashes?.[name] !== hash))
    throw new Error('The preview runtime source has changed. Run the image conversion step again.');
  for (const name of [
    'out.js',
    'load.js',
    'arg-module.js',
    'runner.js',
    'index.html',
    'stack.js',
    'stack-worker.js',
    'c2w-net-proxy.wasm.gzip',
  ]) {
    if (!artifact.files[name]) throw new Error(`Required preview asset is missing: ${name}`);
  }
  await prepareWorker(artifact.version);
  process.exit(0);
}
const ref = 'v0.8.5';
if (mode === '--repack' || mode === '--check') {
  const previous = JSON.parse(
    await readFile(resolve(output, 'manifest.json'), 'utf8').catch(() => '{}'),
  );
  if (
    previous.container2wasm !== ref ||
    containerSources.some((name) => previous.sourceHashes?.[name] !== sourceHashes[name])
  )
    throw new Error(
      'Container assets are missing or do not match the source. Convert the image again with --convert.',
    );
  if (mode === '--check') {
    console.log('Container assets match the current source.');
    process.exit(0);
  }
} else {
  console.log(`Starting container2wasm conversion. Running the ${builder} image build and the c2w conversion.`);
  function run(command, args) {
    const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', shell: false });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`${command} failed.`);
  }
  const tag = 'workspace-preview:local';
  const socketValue =
    values.socket ??
    (builder === 'podman'
      ? capture(['info', '--format', '{{.Host.RemoteSocket.Path}}'])
      : process.env.DOCKER_HOST?.startsWith('unix://')
        ? process.env.DOCKER_HOST
        : '/var/run/docker.sock');
  const socket = socketValue.startsWith('unix://') ? socketValue.slice(7) : socketValue;
  if (!socket.startsWith('/') || socket.includes(','))
    throw new Error(
      'Specify a Unix socket for --socket as an absolute /run/... path or in the unix:///run/... form.',
    );
  const converterTag = 'workspace-preview-converter:local';
  run(builder, [
    'build',
    '--platform=linux/amd64',
    '-f',
    'deploy/preview/Dockerfile',
    '-t',
    tag,
    '.',
  ]);
  run(builder, [
    'build',
    '--platform=linux/amd64',
    '-f',
    'deploy/preview/Dockerfile.convert',
    '-t',
    converterTag,
    '.',
  ]);
  function capture(args) {
    const result = spawnSync(builder, args, {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
      shell: false,
    });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`${builder} ${args[0]} failed.`);
    return result.stdout.trim();
  }
  const containerId = capture([
    'create',
    '--platform=linux/amd64',
    ...(builder === 'podman' ? ['--security-opt', 'label=disable'] : []),
    '--mount',
    `type=bind,src=${socket},dst=/run/preview-engine.sock`,
    '--env',
    `PREVIEW_BUILDER=${builder}`,
    '--env',
    'DOCKER_HOST=unix:///run/preview-engine.sock',
    '--env',
    'CONTAINER_HOST=unix:///run/preview-engine.sock',
    converterTag,
    tag,
  ]);
  if (!/^[a-f0-9]{64}$/.test(containerId))
    throw new Error('Cannot determine the conversion container ID.');
  try {
    run(builder, ['start', '--attach', containerId]);
    if (capture(['inspect', '--format', '{{.State.ExitCode}}', containerId]) !== '0')
      throw new Error('The conversion container failed.');
    run(builder, ['cp', `${containerId}:/out/.`, output]);
  } finally {
    run(builder, ['rm', '-f', containerId]);
  }
}
/** Splits each large asset into parts below the static host file size limit. */
async function split() {
  const parts = {};
  for (const name of splitNames) {
    const previous = (await readdir(output))
      .filter((file) => file.startsWith(`${name}.`) && /^\d{3}$/.test(file.slice(name.length + 1)))
      .sort();
    const data = await readFile(resolve(output, name)).catch(() => undefined);
    if (!data) {
      if (!previous.length) throw new Error(`Preview asset is missing: ${name}`);
      parts[name] = previous;
      continue;
    }
    await Promise.all(previous.map((file) => rm(resolve(output, file))));
    parts[name] = [];
    for (let offset = 0; offset < data.length; offset += partSize) {
      const part = `${name}.${String(parts[name].length).padStart(3, '0')}`;
      await writeFile(resolve(output, part), data.subarray(offset, offset + partSize));
      parts[name].push(part);
    }
    await rm(resolve(output, name));
  }
  return parts;
}
const parts = await split();
const versionHash = createHash('sha256').update(ref).update(JSON.stringify(sourceHashes));
for (const name of [
  'packages/preview/scripts/prepare.mjs',
  ...['out.js', 'load.js', 'arg-module.js', ...Object.values(parts).flat()].map(
    (name) => `apps/web/public/preview-runtime/${name}`,
  ),
])
  versionHash.update(name).update(await readFile(resolve(root, name)));
const assetVersion = versionHash.digest('hex').slice(0, 32);
const cacheDir = resolve(source, '.cache/container2wasm', ref);
const patched = 'globalThis.previewNetworkFetch(connObj.address, connObj.request)';
/**
 * Returns an official container2wasm file for the pinned ref. The first download is kept in
 * packages/preview/.cache and reused. Without a cached copy, a failed download falls back to the
 * copy from the previous conversion in the output folder.
 */
async function official(url, name, previous) {
  const target = resolve(cacheDir, name);
  const cached = await readFile(target).catch(() => undefined);
  if (cached) return cached;
  let data;
  try {
    const response = await globalThis.fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    data = new Uint8Array(await response.arrayBuffer());
  } catch (error) {
    data = await previous().catch(() => undefined);
    if (!data)
      throw new Error(`Official file download failed and there is no copy to reuse: ${url} (${error})`);
    console.warn(`Download failed; reusing the copy from the previous conversion: ${name}`);
  }
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, data);
  return data;
}
async function download(path, name = path.split('/').at(-1)) {
  const data = await official(
    `https://raw.githubusercontent.com/container2wasm/container2wasm/${ref}/${path}`,
    path,
    async () => {
      const text = await readFile(resolve(output, name), 'utf8');
      return text.replace(patched, 'fetch(connObj.address, connObj.request)');
    },
  );
  const target = resolve(output, name);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, data);
  return target;
}
for (const name of ['stack.js', 'stack-worker.js', 'wasi-util.js'])
  await download(`examples/emscripten/htdocs/${name}`, `source/${name}`);
const stackPath = resolve(output, 'source/stack.js');
const stack = await readFile(stackPath, 'utf8');
const needle = 'fetch(connObj.address, connObj.request)';
if (stack.split(needle).length !== 2)
  throw new Error('The official network code differs from what was expected. Review the policy hookup.');
await writeFile(stackPath, stack.replace(needle, patched));
const options = {
  bundle: true,
  platform: 'browser',
  format: 'iife',
  nodePaths: [resolve(source, 'node_modules')],
};
await build({
  ...options,
  entryPoints: [stackPath],
  outfile: resolve(output, 'stack.js'),
  globalName: 'Stack',
});
await build({
  ...options,
  entryPoints: [resolve(output, 'source/stack-worker.js')],
  outfile: resolve(output, 'stack-worker.js'),
});
await build({
  ...options,
  entryPoints: [resolve(source, 'runtime/runner.ts')],
  format: 'esm',
  define: {
    __PREVIEW_ASSET_VERSION__: JSON.stringify(assetVersion),
    __PREVIEW_PARTS__: JSON.stringify(parts),
  },
  external: ['./out.js'],
  outfile: resolve(output, 'runner.js'),
});
await copyFile(resolve(source, 'runtime/index.html'), resolve(output, 'index.html'));
await download('LICENSE', 'container2wasm-LICENSE');
const network = await official(
  `https://github.com/container2wasm/container2wasm/releases/download/${ref}/c2w-net-proxy.wasm`,
  'c2w-net-proxy.wasm',
  async () => gunzipSync(await readFile(resolve(output, 'c2w-net-proxy.wasm.gzip'))),
);
await writeFile(resolve(output, 'c2w-net-proxy.wasm.gzip'), gzipSync(network));
const files = {};
for (const name of await readdir(output, { recursive: true })) {
  if (
    name.startsWith('source') ||
    name === 'manifest.json' ||
    !(await stat(resolve(output, name))).isFile()
  )
    continue;
  files[name] = createHash('sha256')
    .update(await readFile(resolve(output, name)))
    .digest('hex');
}
await writeFile(
  resolve(output, 'manifest.json'),
  JSON.stringify(
    { protocol: 2, container2wasm: ref, version: assetVersion, sourceHashes, parts, files },
    null,
    2,
  ),
);
await prepareWorker(assetVersion);
console.log(`Preview assets ready: ${output}`);
