import type { Metadata } from 'next';
import './globals.css';
import { RuntimeDevtools } from '@/components/runtime-devtools';
import { PreviewDownloads } from '@/components/preview-downloads';
export const metadata: Metadata = {
  title: 'AI Agent Workspace',
  description: '대화에서 시작해 파일로 완성하는 개인 AI 작업 공간',
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Sans+KR:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        {children}
        <RuntimeDevtools />
        <PreviewDownloads />
      </body>
    </html>
  );
}
