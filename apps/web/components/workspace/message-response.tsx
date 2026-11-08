'use client';
import { Markdown } from '@/components/ui/markdown';

export function MessageResponse({
  children,
  streaming = false,
}: {
  children: string;
  streaming?: boolean;
}) {
  return (
    <Markdown isAnimating={streaming} skipHtml>
      {children}
    </Markdown>
  );
}
