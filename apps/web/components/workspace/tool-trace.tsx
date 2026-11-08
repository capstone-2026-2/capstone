'use client';

import { useState, type ComponentProps } from 'react';
import { CircleAlert, LoaderCircle, Terminal } from 'lucide-react';
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
  TraceDescription,
} from '@/components/ui/trace';
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
} from '@/components/ui/code-block';

export function ToolTrace(props: ComponentProps<typeof ToolTraceStep>) {
  return (
    <Trace>
      <ToolTraceStep {...props} />
    </Trace>
  );
}

export function ToolTraceStep({
  name,
  command,
  arguments: args,
  output,
  status = 'completed',
  isError = false,
  result,
}: {
  name: string;
  command?: string;
  arguments?: Record<string, unknown>;
  output?: string;
  status?: 'running' | 'completed' | 'interrupted' | 'retry' | 'accepted';
  isError?: boolean;
  result?: unknown;
}) {
  const [open, setOpen] = useState<boolean>();
  const running = status === 'running' || status === 'retry';
  const interrupted = status === 'interrupted';
  const failed =
    isError ||
    (typeof result === 'object' &&
      result !== null &&
      'isError' in result &&
      result.isError === true);
  const label = interrupted ? '중단됨' : failed ? '실패' : running ? '실행 중' : '완료';
  const title = command ?? name;
  const input = command ?? (args ? JSON.stringify(args, null, 2) : undefined);
  return (
    <TraceCollapsible open={open ?? (interrupted || (running && !!output))} onOpenChange={setOpen}>
      <TraceCollapsibleTrigger title={`${title} · ${label}`}>
        <TraceLine status={failed || interrupted ? 'error' : running ? 'running' : undefined}>
          <TraceIcon>
            {running ? (
              <LoaderCircle className="spinning" />
            ) : failed || interrupted ? (
              <CircleAlert />
            ) : (
              <Terminal />
            )}
          </TraceIcon>
          <TraceTitle>{title}</TraceTitle>
          <TraceDescription>{label}</TraceDescription>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="grid gap-2">
        {input && (
          <CodeBlock size="sm">
            <CodeBlockActions>
              <CodeBlockCopyButton value={input} />
            </CodeBlockActions>
            <CodeBlockContent wrap className="max-h-48">
              {command ? `$ ${input}` : input}
            </CodeBlockContent>
          </CodeBlock>
        )}
        {output && (
          <CodeBlock size="sm" variant={failed ? 'destructive' : 'default'}>
            <CodeBlockActions>
              <CodeBlockCopyButton value={output} />
            </CodeBlockActions>
            <CodeBlockContent wrap className="max-h-64">
              {output}
            </CodeBlockContent>
          </CodeBlock>
        )}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
}
