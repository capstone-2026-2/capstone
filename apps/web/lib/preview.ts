const disabled = () => Promise.reject(new Error('Preview mode is disabled.'));

export const loadPreview = (): Promise<typeof import('@workspace/preview')> =>
  process.env.NEXT_PUBLIC_PREVIEW_MODE === 'true' ? import('@workspace/preview') : disabled();

export const loadPreviewSettings = (): Promise<typeof import('@workspace/preview/settings')> =>
  process.env.NEXT_PUBLIC_PREVIEW_MODE === 'true' ? import('@workspace/preview/settings') : disabled();

export const loadPreviewDownloads = (): Promise<typeof import('@workspace/preview/downloads')> =>
  process.env.NEXT_PUBLIC_PREVIEW_MODE === 'true'
    ? import('@workspace/preview/downloads')
    : disabled();
