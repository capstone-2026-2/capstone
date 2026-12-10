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
      <body>
        {children}
        <RuntimeDevtools />
        <PreviewDownloads />
      </body>
    </html>
  );
}
