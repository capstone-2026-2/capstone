export type DownloadKind = 'model' | 'runtime';
export type DownloadProgress =
  | { kind: DownloadKind; status: 'progress'; loaded: number; total: number }
  | { kind: DownloadKind; status: 'done' }
  | { kind: DownloadKind; status: 'error'; message: string };

const listeners = new Set<(progress: DownloadProgress) => void>();
/** Calls the listener for each model and container asset download change. */
export function subscribeDownloads(listener: (progress: DownloadProgress) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function reportDownload(progress: DownloadProgress) {
  for (const listener of listeners) listener(progress);
}
