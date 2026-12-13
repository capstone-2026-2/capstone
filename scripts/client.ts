import { randomUUID } from 'node:crypto';

export const testUrl = process.env.TEST_URL;

/** Cookie-keeping HTTP client for a running workspace server. */
export function client(base = testUrl) {
  let cookie = '';
  async function raw(
    path: string,
    method = 'GET',
    body?: unknown,
    headers: Record<string, string> = { Origin: new URL(base!).origin },
  ) {
    const json = body !== undefined && !(body instanceof FormData);
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...headers,
        ...(cookie ? { Cookie: cookie } : {}),
        ...(json ? { 'Content-Type': 'application/json' } : {}),
      },
      body: json ? JSON.stringify(body) : (body as FormData | undefined),
      redirect: 'manual',
    });
    const set = response.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0]!;
    return response;
  }
  const rpcRaw = (path: string, input?: unknown, mutation = false) =>
    mutation
      ? raw(`/api/trpc/${path}`, 'POST', input)
      : raw(
          `/api/trpc/${path}${input === undefined ? '' : `?input=${encodeURIComponent(JSON.stringify(input))}`}`,
        );
  async function rpc<T>(path: string, input?: unknown, mutation = false): Promise<T> {
    const response = await rpcRaw(path, input, mutation);
    const data = await response.json();
    if (!response.ok) throw new Error(`${path}: ${response.status} ${data.error?.message}`);
    return data.result.data;
  }
  return {
    raw,
    rpcRaw,
    rpc,
    login: (email: string, password: string) => raw('/api/auth/login', 'POST', { email, password }),
    upload(projectId: string, name: string, content: string) {
      const form = new FormData();
      form.append('file', new Blob([content]), name);
      return raw(
        `/api/library/files/upload?${new URLSearchParams({ projectId, name })}`,
        'POST',
        form,
      );
    },
    createProject: (name: string) => rpc<{ id: string }>('projects.create', { name }, true),
    createSession: (projectId: string, title: string) =>
      rpc<{ id: string }>('sessions.create', { projectId, title }, true),
    submit: (sessionId: string, text: string, requestId: string = randomUUID()) =>
      rpc<{ id: string }>('sessions.submit', { sessionId, requestId, text, skillIds: [] }, true),
  };
}

export async function adminClient() {
  const email = process.env.TEST_ADMIN_EMAIL;
  const password = process.env.TEST_ADMIN_PASSWORD;
  if (!testUrl || !email || !password)
    throw new Error('Set TEST_URL, TEST_ADMIN_EMAIL and TEST_ADMIN_PASSWORD for a test server.');
  const admin = client();
  const response = await admin.login(email, password);
  if (!response.ok) throw new Error(`Admin login failed: ${response.status}`);
  return admin;
}
