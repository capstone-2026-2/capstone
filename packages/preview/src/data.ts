import { Buffer } from 'buffer';
import { validateSkillBundle } from '@workspace/contracts/skills';
import { SKILL_CREATOR_ID, skillCreatorMarkdown } from '@workspace/contracts/builtin-skills';
import type { FileEntry, WorkspaceEvent } from '@workspace/contracts';
import { fail, session } from './store.ts';
import type { Outputs, State, StoredFile } from './types.ts';

export const uploadMaxBytes = 32 * 1024 * 1024;
export function pathInWorkspace(value: string) {
  const valuePath = value.startsWith('/') ? value : `/workspace/${value === '.' ? '' : value}`;
  if (
    valuePath.length > 2048 ||
    valuePath.includes('\\') ||
    [...valuePath].some(
      (character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127,
    ) ||
    valuePath.split('/').includes('..')
  )
    fail('작업 폴더 안의 경로를 지정하십시오.');
  const path = valuePath
    .split('/')
    .filter((part) => part && part !== '.')
    .join('/');
  if (path !== 'workspace' && !path.startsWith('workspace/'))
    fail('작업 폴더 안의 경로를 지정하십시오.');
  return `/${path}`;
}
export function fileList(files: StoredFile[], directory: string): FileEntry[] {
  const prefix = `${pathInWorkspace(directory)}/`;
  const result = new Map<string, FileEntry>();
  for (const file of files) {
    if (!file.path.startsWith(prefix)) continue;
    const relative = file.path.slice(prefix.length);
    const name = relative.split('/')[0]!;
    if (!name) continue;
    const kind = relative.includes('/') ? 'directory' : 'file';
    result.set(name, {
      name,
      path: prefix + name,
      kind,
      size: kind === 'file' ? file.data.size : 0,
      mtimeMs: file.mtimeMs,
    });
  }
  return [...result.values()].sort((a, b) => a.name.localeCompare(b.name));
}
export function emit(state: State, id: string, event: Omit<WorkspaceEvent, 'id' | 'sessionId'>) {
  const row = session(state, id);
  row.summary.updatedAt = new Date().toISOString();
  row.events.push({ ...event, id: String(++row.sequence), sessionId: id } as WorkspaceEvent);
}
export function status(
  state: State,
  id: string,
  value: Outputs['sessions']['snapshot']['session']['status'],
) {
  session(state, id).summary.status = value;
  emit(state, id, { type: 'session.status', data: { status: value } });
}
export function project(state: State, id: string | null) {
  if (id && (!state.projects[id] || state.projects[id].status !== 'active'))
    fail('프로젝트를 찾을 수 없거나 삭제 중입니다.', 'NOT_FOUND');
}
/** Allows the project owner and its members. */
export function usableProject(state: State, id: string | null, userId: string) {
  project(state, id);
  if (
    id &&
    state.projects[id]!.ownerId !== userId &&
    !(state.team.members[id] ?? []).includes(userId)
  )
    fail('프로젝트를 찾을 수 없거나 삭제 중입니다.', 'NOT_FOUND');
}
/** Allows only the project owner. */
export function ownedProject(state: State, id: string | null, userId: string) {
  project(state, id);
  if (id && state.projects[id]!.ownerId !== userId)
    fail('공유 프로젝트는 소유자만 수정할 수 있습니다.', 'FORBIDDEN');
}
export function ownedSession(state: State, id: string, userId: string) {
  const row = session(state, id);
  if (row.ownerId !== userId) fail('작업을 찾을 수 없습니다.', 'NOT_FOUND');
  return row;
}
export function builtinSkill(): Outputs['skills']['get'] {
  return {
    id: SKILL_CREATOR_ID,
    ...validateSkillBundleBrowser({
      files: [{ path: 'SKILL.md', data: Buffer.from(skillCreatorMarkdown).toString('base64') }],
    }),
    authorId: 'system',
    visibility: 'builtin',
    revision: 1,
    sourceSkillId: null,
    updatedAt: '2026-11-08T00:00:00.000Z',
  };
}
export function validateSkillBundleBrowser(value: unknown) {
  return validateSkillBundle(value);
}
export function getSkill(state: State, id: string) {
  return id === SKILL_CREATOR_ID
    ? builtinSkill()
    : (state.skills[id] ?? fail('스킬을 찾을 수 없습니다.', 'NOT_FOUND'));
}
export function saveSkill(
  state: State,
  actorId: string,
  input: { files: { path: string; data: string }[]; id?: string; revision?: number },
) {
  const bundle = validateSkillBundleBrowser(input);
  const current = input.id ? getSkill(state, input.id) : undefined;
  if (current && (current.authorId !== actorId || current.revision !== input.revision))
    fail('스킬의 권한이나 버전이 다릅니다. 목록을 다시 불러오십시오.', 'CONFLICT');
  const visibility = current?.visibility ?? 'personal';
  if (
    Object.values(state.skills).some(
      (row) => row.id !== input.id && row.name === bundle.name && row.visibility === visibility,
    )
  )
    fail('같은 이름의 스킬이 있습니다.', 'CONFLICT');
  const id = current?.id ?? crypto.randomUUID();
  state.skills[id] = {
    id,
    ...bundle,
    authorId: actorId,
    visibility,
    revision: (current?.revision ?? 0) + 1,
    sourceSkillId: current?.sourceSkillId ?? null,
    updatedAt: new Date().toISOString(),
  };
  return { id };
}
export function saveLibrary(
  state: State,
  ownerId: string,
  projectId: string | null,
  name: string,
  data: Blob,
  replace: boolean,
): void {
  ownedProject(state, projectId, ownerId);
  if (data.size > uploadMaxBytes) fail('파일 크기 제한을 초과했습니다.', 'PAYLOAD_TOO_LARGE');
  const existing = Object.values(state.library).find(
    (row) =>
      row.projectId === projectId && row.name === name && (projectId || row.ownerId === ownerId),
  );
  if (existing && !replace)
    fail('같은 이름의 자료가 있습니다. 교체하거나 다른 이름으로 추가하십시오.', 'CONFLICT');
  const id = existing?.id ?? crypto.randomUUID();
  state.library[id] = {
    id,
    projectId,
    ownerId,
    name,
    data,
    size: data.size,
    updatedAt: new Date().toISOString(),
  };
}
