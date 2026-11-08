import { ROOT_CONVERSATION_ID, type EntryRecord, type LiveState } from '@earendil-works/pi-durable';
import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import type { Message } from '@earendil-works/pi-ai';
import type { ChatMessage } from '@workspace/contracts';
import type { PostgresStorage } from '@workspace/persistence/pi-storage';

function textOf(message: Message): string {
  if (typeof message.content === 'string') return message.content;
  return message.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n');
}
export function projectEntries(entries: readonly EntryRecord[], live?: LiveState): ChatMessage[] {
  const messages: ChatMessage[] = [];
  for (const entry of entries) {
    if (
      !['pi.user', 'pi.assistant', 'pi.tool-result', 'workspace.skill-input'].includes(entry.kind)
    )
      continue;
    for (const [index, message] of (entry.model ?? []).entries()) {
      if (message.role === 'system') continue;
      let text = textOf(message);
      if (
        entry.kind === 'workspace.skill-input' &&
        message.role === 'user' &&
        entry.data &&
        typeof entry.data === 'object' &&
        !Array.isArray(entry.data) &&
        typeof entry.data.text === 'string'
      ) {
        text = entry.data.text;
      }
      if (message.role === 'assistant' && !text) continue;
      messages.push({
        id: `${entry.id}:${index}`,
        role: message.role === 'toolResult' ? 'tool' : message.role,
        text,
        ...(message.role === 'toolResult'
          ? { toolName: message.toolName, isError: message.isError }
          : {}),
      });
    }
  }
  const current = live?.generation?.message;
  if (current) {
    const text = textOf(current);
    if (text) messages.push({ id: 'streaming', role: 'assistant', text });
  }
  return messages;
}
export async function persistedProjection(storage: PostgresStorage) {
  // Pi creates the root conversation on first execution, after the app session exists.
  if (!(await storage.conversation(ROOT_CONVERSATION_ID, BACKGROUND_CONTEXT)))
    return { messages: [] as ChatMessage[], live: undefined, before: undefined };
  const entries = await storage.scanEntries(
    { conversationId: ROOT_CONVERSATION_ID, order: 'descending' },
    200,
    undefined,
    BACKGROUND_CONTEXT,
  );
  const record = await storage.findDocument(
    { kind: 'pi.live', scope: { kind: 'conversation', conversationId: ROOT_CONVERSATION_ID } },
    'current',
    BACKGROUND_CONTEXT,
  );
  const doc = record ? await storage.document(record.id, 'current', BACKGROUND_CONTEXT) : undefined;
  const live = doc?.value as LiveState | undefined;
  return {
    messages: projectEntries([...entries.items].reverse(), live),
    live,
    before: entries.next ? entries.items.at(-1)?.id : undefined,
  };
}
