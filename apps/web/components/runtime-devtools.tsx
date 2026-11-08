'use client';

import dynamic from 'next/dynamic';

export const RuntimeDevtools =
  process.env.NODE_ENV === 'development'
    ? dynamic(() => import('./runtime-devtools-panel'), { ssr: false })
    : () => null;
