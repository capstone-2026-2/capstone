import { z } from 'zod';
import { libraryFilename } from '@workspace/contracts';
import {
  emit,
  ownedSession,
  pathInWorkspace,
  saveLibrary,
  uploadMaxBytes,
  usableProject,
} from './data.ts';
import { PreviewStore, currentUser, fail } from './store.ts';
import type { PreviewActor } from './types.ts';

const stores = new Map<string, PreviewStore>();
const mime: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  pdf: 'application/pdf',
  txt: 'text/plain; charset=utf-8',
  md: 'text/plain; charset=utf-8',
  json: 'application/json',
  csv: 'text/csv; charset=utf-8',
  svg: 'image/svg+xml',
};
export async function fileResponse(request: Request, actor: PreviewActor): Promise<Response> {
  try {
    const key = JSON.stringify([actor.workspaceId, actor.userId]);
    let store = stores.get(key);
    if (!store) {
      store = new PreviewStore(actor);
      stores.set(key, store);
    }
    const generation = (await store.read()).generation;
    const userId = currentUser(await store.read()).id;
    const url = new URL(request.url);
    const sessionMatch = /^\/api\/sessions\/([^/]+)\/files\/(content|upload)$/.exec(url.pathname);
    const libraryMatch = /^\/api\/library\/files\/([^/]+)\/content$/.exec(url.pathname);
    const upload = url.pathname === '/api/library/files/upload';
    if (!sessionMatch && !libraryMatch && !upload)
      return new Response('Not found', { status: 404 });
    if (request.method === 'POST' && (upload || sessionMatch?.[2] === 'upload')) {
      if (Number(request.headers.get('content-length') ?? 0) > uploadMaxBytes + 65536)
        fail('파일 크기 제한을 초과했습니다.', 'PAYLOAD_TOO_LARGE');
      const data = await request.formData();
      const file = data.get('file');
      if (!(file instanceof File) || file.size > uploadMaxBytes)
        fail('파일과 크기 제한을 확인하십시오.', 'PAYLOAD_TOO_LARGE');
      const name = libraryFilename.parse(url.searchParams.get('name') ?? file.name);
      const bytes = new Blob([await file.arrayBuffer()]);
      await store.change((state) => {
        if (upload) {
          const projectId = z.uuid().nullable().parse(url.searchParams.get('projectId'));
          saveLibrary(
            state,
            userId,
            projectId,
            name,
            bytes,
            url.searchParams.get('replace') === '1',
          );
        } else {
          const id = z.uuid().parse(sessionMatch![1]);
          const row = ownedSession(state, id, userId);
          if (
            !['idle', 'paused', 'error'].includes(row.summary.status) ||
            row.requests.some((r) => r.status === 'running')
          )
            fail('작업 실행과 복구를 마친 뒤 업로드하십시오.', 'CONFLICT');
          const directory = pathInWorkspace(url.searchParams.get('path') ?? 'work');
          if (directory !== '/workspace/work' && !directory.startsWith('/workspace/work/'))
            fail('작업 폴더 안에 업로드하십시오.');
          const path = `${directory}/${name}`;
          if (row.files.some((file) => file.path === path))
            fail('같은 이름의 파일이 있습니다.', 'CONFLICT');
          row.files.push({ path, data: bytes, mtimeMs: Date.now() });
          emit(state, id, { type: 'files.changed', data: {} });
        }
      }, generation);
      return Response.json({ ok: true });
    }
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });
    const state = await store.read();
    let data: Blob;
    let name: string;
    if (libraryMatch) {
      const file =
        state.library[z.uuid().parse(libraryMatch[1])] ??
        fail('자료 파일을 찾을 수 없습니다.', 'NOT_FOUND');
      if (file.projectId) usableProject(state, file.projectId, userId);
      else if (file.ownerId !== userId) fail('자료 파일을 찾을 수 없습니다.', 'NOT_FOUND');
      data = file.data;
      name = file.name;
    } else {
      const path = pathInWorkspace(url.searchParams.get('path') ?? '.');
      const file =
        ownedSession(state, z.uuid().parse(sessionMatch![1]), userId).files.find(
          (file) => file.path === path,
        ) ?? fail('파일을 찾을 수 없습니다.', 'NOT_FOUND');
      data = file.data;
      name = path.split('/').at(-1)!;
    }
    return new Response(data, {
      headers: {
        'Content-Type':
          mime[name.split('.').at(-1)?.toLowerCase() ?? ''] ?? 'application/octet-stream',
        'Content-Disposition': `${url.searchParams.get('download') === '1' ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(name)}`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : '';
    const status =
      code === 'NOT_FOUND'
        ? 404
        : code === 'UNAUTHORIZED'
          ? 401
          : code === 'FORBIDDEN'
            ? 403
            : code === 'CONFLICT'
              ? 409
              : code === 'PAYLOAD_TOO_LARGE'
                ? 413
                : 400;
    return Response.json(
      { message: error instanceof Error ? error.message : '파일 작업에 실패했습니다.' },
      { status },
    );
  }
}
