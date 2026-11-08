'use client';
import type { ComponentProps } from 'react';
import {
  MessageScroller,
  MessageScrollerProvider,
  MessageScrollerViewport,
  MessageScrollerContent,
  MessageScrollerButton,
} from '@/components/ui/message-scroller';
import { cn } from '@/lib/utils';

export function Conversation({ className, ...props }: ComponentProps<typeof MessageScroller>) {
  return (
    <MessageScrollerProvider autoScroll>
      <MessageScroller className={cn('conversation', className)} role="log" {...props} />
    </MessageScrollerProvider>
  );
}
export function ConversationContent({
  className,
  ...props
}: ComponentProps<typeof MessageScrollerContent>) {
  return (
    <MessageScrollerViewport>
      <MessageScrollerContent className={cn('conversation-content', className)} {...props} />
    </MessageScrollerViewport>
  );
}
export function ConversationScrollButton() {
  return <MessageScrollerButton aria-label="최근 메시지로 이동" />;
}
