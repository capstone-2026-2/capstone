import { z } from 'zod';
import { skillSelection } from './skills.ts';

export const sessionStatus = z.enum([
  'idle',
  'provisioning',
  'running',
  'paused',
  'interrupted',
  'error',
  'deleting',
]);
export type SessionStatus = z.infer<typeof sessionStatus>;
export const createSessionInput = z.object({
  title: z.string().trim().min(1).max(100).default('새 작업'),
  projectId: z.uuid().nullable().default(null),
});
export const libraryScope = z.object({ projectId: z.uuid().nullable().default(null) });
export const libraryFilename = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .refine(
    (name) =>
      name !== '.' &&
      name !== '..' &&
      !/[/\\]/.test(name) &&
      ![...name].some(
        (character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127,
      ),
    '파일 이름을 확인하십시오.',
  );
export interface LibrarySyncState {
  token: string;
  dirty: boolean;
  entries: Record<string, string>;
}
export const submitInput = z.object({
  requestId: z.uuid(),
  text: z.string().trim().min(1).max(100_000),
  skillIds: skillSelection.default([]),
});
export const resumeInput = z.object({
  decision: z.enum(['continue', 'retry', 'accept']),
  callId: z.string().max(300).optional(),
  result: z.string().max(100_000).optional(),
});
export const fileQuery = z.object({ path: z.string().max(2048).default('.') });
export interface SessionSummary {
  id: string;
  title: string;
  status: SessionStatus;
  sandboxName: string;
  projectId?: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface QueueItem {
  id: string;
  text: string;
  status: string;
  createdAt: string;
}
export interface ToolCall {
  callId: string;
  name: string;
  arguments: Record<string, unknown>;
  status: 'running' | 'completed' | 'interrupted' | 'retry' | 'accepted';
  output: string;
  result?: unknown;
}
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'tool';
  text: string;
  toolName?: string;
  isError?: boolean;
}
export interface FileEntry {
  name: string;
  path: string;
  kind: 'file' | 'directory' | 'symlink';
  size: number;
  mtimeMs: number;
}
export interface Snapshot {
  session: SessionSummary;
  messages: ChatMessage[];
  queue: QueueItem[];
  tools: ToolCall[];
  cursor: string;
  before?: number;
}
const eventBase = { id: z.string(), sessionId: z.uuid() };
const messageSchema = z.object({
  id: z.string(),
  role: z.enum(['user', 'assistant', 'tool']),
  text: z.string(),
  toolName: z.string().optional(),
  isError: z.boolean().optional(),
});
export const workspaceEventSchema = z.discriminatedUnion('type', [
  z.object({
    ...eventBase,
    type: z.literal('session.status'),
    data: z.object({ status: sessionStatus }),
  }),
  z.object({ ...eventBase, type: z.literal('queue.changed'), data: z.object({}) }),
  z.object({
    ...eventBase,
    type: z.literal('conversation.changed'),
    data: z.object({ messages: z.array(messageSchema) }),
  }),
  z.object({
    ...eventBase,
    type: z.literal('tool.started'),
    data: z.object({ callId: z.string(), name: z.string(), arguments: z.unknown() }),
  }),
  z.object({
    ...eventBase,
    type: z.literal('tool.output'),
    data: z.object({ callId: z.string(), output: z.string() }),
  }),
  z.object({
    ...eventBase,
    type: z.literal('tool.completed'),
    data: z.object({ callId: z.string() }),
  }),
  z.object({ ...eventBase, type: z.literal('files.changed'), data: z.object({}) }),
  z.object({ ...eventBase, type: z.literal('skills.changed'), data: z.object({}) }),
  z.object({ ...eventBase, type: z.literal('error'), data: z.object({ message: z.string() }) }),
]);
export type WorkspaceEvent = z.infer<typeof workspaceEventSchema>;
export interface ApiError {
  code: string;
  message: string;
}

export function eventCursor(value: unknown): string {
  if (
    typeof value !== 'string' ||
    !/^\d{1,19}$/.test(value) ||
    BigInt(value) > 9_223_372_036_854_775_807n
  )
    return '0';
  return value;
}
