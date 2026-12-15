import type { inferRouterInputs, inferRouterOutputs } from '@trpc/server';
import type { AppRouter } from '@workspace/api/router';
import type { LocalModelName } from './local-models.ts';
import type {
  ChatMessage,
  QueueItem,
  Snapshot,
  ToolCall,
  WorkspaceEvent,
} from '@workspace/contracts';
import type { SkillSnapshot } from '@workspace/contracts/skills';

export type Outputs = inferRouterOutputs<AppRouter>;
export type Inputs = inferRouterInputs<AppRouter>;
export interface PreviewActor {
  userId: string;
  workspaceId: string;
}
export interface ModelSettings {
  provider?: 'local' | 'server' | 'terminal' | 'demo';
  sandbox?: 'almostnode' | 'wasm';
  localModel?: LocalModelName;
  baseUrl: string;
  model: string;
  apiKey: string;
  allowedOrigins: string[];
}
export interface StoredFile {
  path: string;
  data: Blob;
  mtimeMs: number;
}
export interface WireMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_call_id?: string;
  tool_calls?: { id: string; type: 'function'; function: { name: string; arguments: string } }[];
}
export interface Request extends QueueItem {
  skillIds: string[];
  skills: SkillSnapshot[];
  kind: 'input' | 'continue';
  started: boolean;
}
export interface PreviewUser {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'member';
  disabled: boolean;
  salt: string;
  passwordHash: string;
  createdAt: string;
}
export interface AuditRow {
  id: string;
  actorId: string | null;
  action: string;
  outcome: 'ok' | 'denied' | 'error';
  resource: string | null;
  createdAt: string;
}
export interface Team {
  users: Record<string, PreviewUser>;
  invitations: Record<string, { email: string; expiresAt: number; used: boolean }>;
  members: Record<string, string[]>;
  audit: AuditRow[];
  current: string | null;
}
export interface Session {
  ownerId: string;
  summary: Snapshot['session'];
  messages: ChatMessage[];
  wire: WireMessage[];
  requests: Request[];
  tools: ToolCall[];
  files: StoredFile[];
  artifacts: Outputs['files']['artifacts'];
  events: WorkspaceEvent[];
  sequence: number;
}
export interface State {
  generation: string;
  settings: ModelSettings;
  sessions: Record<string, Session>;
  projects: Record<string, Outputs['projects']['create'] & { ownerId: string }>;
  library: Record<string, Outputs['library']['list'][number] & { data: Blob; ownerId: string }>;
  skills: Record<string, Outputs['skills']['get']>;
  registrations: Record<string, string>;
  team: Team;
}
