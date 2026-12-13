import { TRPCError } from '@trpc/server';
import type { PreviewActor, PreviewUser, Session, State } from './types.ts';
import { z } from 'zod';
import { defaultLocalModel } from './local-models.ts';
import { IDBFactory } from 'fake-indexeddb';

// Shared by stores in this document, never backed by the browser's real IndexedDB.
const memoryDatabase = new IDBFactory();
const pageId = crypto.randomUUID();

export const defaultActor: Readonly<PreviewActor> = Object.freeze({
  userId: '00000000-0000-4000-8000-000000000001',
  workspaceId: '00000000-0000-4000-8000-000000000002',
});
export const emptySettings = () => ({
  provider: 'local' as const,
  sandbox: 'almostnode' as const,
  localModel: defaultLocalModel,
  baseUrl: '',
  model: '',
  apiKey: '',
  allowedOrigins: ['https://registry.npmjs.org'],
});
/** Seed administrator for the in-browser team demo. Test value only. */
export const previewAdmin = Object.freeze({
  email: 'admin@example.com',
  password: 'preview-admin-2026',
});
function seedAdmin(): PreviewUser {
  return {
    id: defaultActor.userId,
    email: previewAdmin.email,
    name: '관리자',
    role: 'admin',
    disabled: false,
    salt: 'preview-seed',
    passwordHash: '03c2fed3c430022cbf4e0a43b2ad69b91229e83601e40ec212814004f8d8522c',
    createdAt: new Date().toISOString(),
  };
}
export function initialState(): State {
  return {
    generation: crypto.randomUUID(),
    settings: emptySettings(),
    sessions: {},
    projects: {},
    library: {},
    skills: {},
    registrations: {},
    team: {
      users: { [defaultActor.userId]: seedAdmin() },
      invitations: {},
      members: {},
      audit: [],
      current: null,
    },
  };
}
/** Returns the signed-in, active user. */
export function currentUser(state: State): PreviewUser {
  const user = state.team.current ? state.team.users[state.team.current] : undefined;
  if (!user || user.disabled) fail('로그인이 필요합니다.', 'UNAUTHORIZED');
  return user;
}
export function audit(
  state: State,
  actorId: string | null,
  action: string,
  outcome: 'ok' | 'denied' | 'error',
  resource?: string | null,
) {
  state.team.audit.push({
    id: String(state.team.audit.length + 1),
    actorId,
    action,
    outcome,
    resource: resource ?? null,
    createdAt: new Date().toISOString(),
  });
}
export function fail(
  message: string,
  code: ConstructorParameters<typeof TRPCError>[0]['code'] = 'BAD_REQUEST',
): never {
  throw new TRPCError({ code, message });
}
export function session(state: State, id: string): Session {
  return state.sessions[id] ?? fail('작업을 찾을 수 없습니다.', 'NOT_FOUND');
}
export class PreviewStore {
  readonly scope: string;
  private database?: Promise<IDBDatabase>;
  private generation?: string;
  constructor(readonly actor: Readonly<PreviewActor>) {
    this.actor = Object.freeze(z.object({ userId: z.uuid(), workspaceId: z.uuid() }).parse(actor));
    this.scope = `workspace-preview:${pageId}:${encodeURIComponent(actor.workspaceId)}:${encodeURIComponent(actor.userId)}`;
  }
  private open() {
    if (!this.database)
      this.database = new Promise<IDBDatabase>((resolve, reject) => {
        const request = memoryDatabase.open(this.scope, 1);
        request.onupgradeneeded = () => request.result.createObjectStore('state');
        request.onsuccess = () => {
          request.result.onversionchange = () => {
            request.result.close();
            this.database = undefined;
          };
          resolve(request.result);
        };
        request.onerror = () => {
          this.database = undefined;
          reject(request.error);
        };
      });
    return this.database;
  }
  async change<T>(work: (state: State) => T, generation?: string): Promise<T> {
    const database = await this.open();
    return new Promise<T>((resolve, reject) => {
      const transaction = database.transaction('state', 'readwrite');
      const store = transaction.objectStore('state');
      const request = store.get('current');
      let result: T;
      let error: unknown;
      request.onsuccess = () => {
        try {
          const state: State = request.result ?? initialState();
          const expectedGeneration = generation ?? this.generation;
          if (expectedGeneration && state.generation !== expectedGeneration)
            fail('프리뷰 데이터가 초기화되었습니다.', 'CONFLICT');
          this.generation ??= state.generation;
          result = work(state);
          store.put(state, 'current');
        } catch (caught) {
          error = caught;
          transaction.abort();
        }
      };
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(error ?? transaction.error);
      transaction.onerror = () => reject(error ?? transaction.error);
    });
  }
  async read() {
    const database = await this.open();
    const result = await new Promise<State | undefined>((resolve, reject) => {
      const transaction = database.transaction('state', 'readonly');
      const request = transaction.objectStore('state').get('current');
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
    if (result) this.generation ??= result.generation;
    return result ?? this.change((state) => state);
  }
  async lock<T>(key: string, work: () => Promise<T>) {
    if (!navigator.locks)
      fail(
        '이 브라우저는 작업별 잠금을 지원하지 않습니다. HTTPS 환경의 최신 브라우저를 사용하십시오.',
        'PRECONDITION_FAILED',
      );
    return navigator.locks.request(`${this.scope}:${key}`, work);
  }
  async lease<T>(work: () => Promise<T>) {
    if (!navigator.locks)
      fail('작업별 잠금을 지원하는 브라우저를 사용하십시오.', 'PRECONDITION_FAILED');
    return navigator.locks.request(`${this.scope}:reset`, { mode: 'shared' }, work);
  }
}
