/* eslint-disable @typescript-eslint/no-require-imports -- Next's loader runner loads CommonJS. */
/* global require, module, __dirname */
const { build } = require('esbuild');
const { dirname, resolve } = require('node:path');
const { existsSync, readFileSync } = require('node:fs');

// Opaque-origin workers cannot import the same-origin chunks of a normal Worker
// entry. Return one source module through Next's loader pipeline instead.
module.exports = function workerSource() {
  const callback = this.async();
  const asset = this.getOptions().output === 'asset';
  const manifest = resolve(__dirname, '../../../apps/web/public/preview-runtime/manifest.json');
  let version = 'almostnode-v1';
  if (existsSync(manifest)) {
    this.addDependency(manifest);
    version = JSON.parse(readFileSync(manifest, 'utf8')).version;
  } else this.addMissingDependency?.(manifest);
  build({
    entryPoints: [this.resourcePath],
    bundle: true,
    write: false,
    metafile: true,
    platform: 'browser',
    format: 'iife',
    target: 'es2022',
    minify: true,
    define: { __PREVIEW_ASSET_VERSION__: JSON.stringify(version) },
    plugins: [
      {
        name: 'browser-zlib',
        setup(builder) {
          builder.onResolve({ filter: /^node:zlib$/ }, () => ({
            path: 'zlib',
            namespace: 'browser-zlib',
          }));
          builder.onLoad({ filter: /.*/, namespace: 'browser-zlib' }, () => ({
            contents: "export { ungzip as gunzipSync, gzip as gzipSync, constants } from 'pako';",
            resolveDir: dirname(require.resolve('almostnode')),
          }));
        },
      },
    ],
  }).then((result) => {
    for (const file of Object.keys(result.metafile.inputs))
      if (!file.startsWith('browser-zlib:')) this.addDependency(resolve(file));
    const source = result.outputFiles[0].text;
    callback(null, asset ? source : `export default ${JSON.stringify(source)};`);
  }, callback);
};
