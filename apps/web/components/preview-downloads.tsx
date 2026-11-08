'use client';
import { useEffect } from 'react';
import { Toaster, toast } from 'sonner';
import { previewMode } from '@/lib/api';
import { loadPreviewDownloads } from '@/lib/preview';
import type { DownloadKind } from '@workspace/preview/downloads';

const labels: Record<DownloadKind, string> = {
  model: '로컬 모델',
  runtime: '컨테이너 WASM',
};
const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(0)} MB`;

/** Shows model and container download progress at the bottom center. */
export function PreviewDownloads() {
  useEffect(() => {
    if (!previewMode) return;
    let unsubscribe: (() => void) | undefined;
    let active = true;
    void loadPreviewDownloads().then(({ subscribeDownloads }) => {
      if (!active) return;
      unsubscribe = subscribeDownloads((progress) => {
        const label = labels[progress.kind];
        if (progress.status === 'progress') {
          const percent = progress.total ? Math.floor((progress.loaded / progress.total) * 100) : 0;
          toast.loading(`${label} 다운로드 중`, {
            id: progress.kind,
            description:
              progress.total >= 1024 * 1024
                ? `${percent}% · ${megabytes(progress.loaded)} / ${megabytes(progress.total)}`
                : '파일 크기를 확인하는 중',
          });
        } else if (progress.status === 'done') {
          toast.success(`${label} 준비 완료`, { id: progress.kind, description: undefined });
        } else {
          toast.error(`${label} 다운로드 실패`, {
            id: progress.kind,
            description: progress.message,
          });
        }
      });
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);
  if (!previewMode) return null;
  return <Toaster position="bottom-center" />;
}
