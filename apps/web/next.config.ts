import type { NextConfig } from 'next';
import { fileURLToPath } from 'node:url';
const preview = process.env.NEXT_PUBLIC_PREVIEW_MODE === 'true';
const previewFile = (path: string) =>
  fileURLToPath(new URL(`../../packages/preview/${path}`, import.meta.url));
const workerLoader = previewFile('loaders/worker-source.cjs');

const config: NextConfig = {
  output: preview ? 'export' : 'standalone',
  images: { unoptimized: preview },
  outputFileTracingRoot: fileURLToPath(new URL('../../', import.meta.url)),
  poweredByHeader: false,
  env: { NEXT_PUBLIC_PREVIEW_MODE: String(preview) },
  experimental: { proxyTimeout: 3_600_000 },
  turbopack: {
    rules: preview
      ? {
          'almostnode.ts': {
            condition: {
              path: /(?:^|\/)packages\/preview\/runtime\/almostnode\.ts$/,
              query: '?worker-source',
            },
            loaders: [workerLoader],
            as: '*.js',
          },
          'service-worker.ts': {
            condition: {
              path: /(?:^|\/)packages\/preview\/src\/service-worker\.ts$/,
              query: '?url',
            },
            loaders: [{ loader: workerLoader, options: { output: 'asset' } }],
            type: 'asset',
          },
        }
      : {},
  },
  webpack(config) {
    if (!preview) return config;
    config.module.rules.push({
      resource: previewFile('runtime/almostnode.ts'),
      resourceQuery: /^\?worker-source$/,
      use: [workerLoader],
    });
    config.module.rules.push({
      resource: previewFile('src/service-worker.ts'),
      resourceQuery: /^\?url$/,
      type: 'asset/resource',
      generator: { filename: 'static/media/[name].[contenthash].js' },
      use: [{ loader: workerLoader, options: { output: 'asset' } }],
    });
    return config;
  },
  async rewrites() {
    if (preview) return [];
    return [
      {
        source: '/api/:path*',
        destination: `${process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:4000'}/api/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          ...(preview
            ? [
                { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
                { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
              ]
            : []),
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'same-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      ...(preview
        ? [
            {
              source: '/_next/static/media/:path*',
              headers: [{ key: 'Service-Worker-Allowed', value: '/' }],
            },
            {
              source: '/_next/static/media/service-worker:asset(.*)',
              headers: [{ key: 'Content-Type', value: 'text/javascript; charset=utf-8' }],
            },
            {
              source: '/preview-runtime/:path*',
              headers: [
                { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
                { key: 'Cache-Control', value: 'no-store' },
              ],
            },
          ]
        : []),
    ];
  },
};
export default config;
