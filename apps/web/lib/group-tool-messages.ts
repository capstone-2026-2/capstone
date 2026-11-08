import type { ChatMessage } from '@workspace/contracts';

export function groupToolMessages(messages: ChatMessage[]): [ChatMessage, ...ChatMessage[]][] {
  const groups: [ChatMessage, ...ChatMessage[]][] = [];
  for (const message of messages) {
    const previous = groups.at(-1);
    if (message.role === 'tool' && previous?.[0]?.role === 'tool') {
      previous.push(message);
    } else {
      groups.push([message]);
    }
  }
  return groups;
}
