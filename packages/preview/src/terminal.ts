import type { WireMessage } from './types.ts';

/** A deterministic tool round trip, with no model or network request. */
export async function terminalTurn(
  messages: WireMessage[],
  signal: AbortSignal,
  onText: (text: string) => Promise<void>,
): Promise<WireMessage> {
  signal.throwIfAborted();
  const last = messages.at(-1);
  if (last?.role === 'tool') {
    const content = last.content ?? '';
    await onText(content);
    return { role: 'assistant', content };
  }
  const input = messages.findLast((message) => message.role === 'user');
  if (!input?.content) throw new Error('실행할 터미널 명령을 입력하십시오.');
  return {
    role: 'assistant',
    content: null,
    tool_calls: [
      {
        id: crypto.randomUUID(),
        type: 'function',
        function: { name: 'bash', arguments: JSON.stringify({ command: input.content }) },
      },
    ],
  };
}
