import type { NextConfig } from 'next';
import { fileURLToPath } from 'node:url';
const preview = process.env.NEXT_PUBLIC_PREVIEW_MODE === 'true';
const config: NextConfig = {
  output: preview ? 'export' : 'standalone',
  images: { unoptimized: preview },
  outputFileTracingRoot: fileURLToPath(new URL('../../', import.meta.url)),
  poweredByHeader: false,
  env: { NEXT_PUBLIC_PREVIEW_MODE: String(preview) },
  experimental: { proxyTimeout: 3_600_000 },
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
