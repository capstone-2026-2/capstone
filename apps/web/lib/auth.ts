import { loadPreview } from '@/lib/preview';

const previewMode = process.env.NEXT_PUBLIC_PREVIEW_MODE === 'true';
const preview = async () => (await loadPreview()).previewAuth();
export interface Actor {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'member';
}
async function send(path: string, data?: object) {
  const response = await fetch(path, {
    method: 'POST',
    cache: 'no-store',
    credentials: 'same-origin',
    ...(data
      ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
      : {}),
  });
  if (!response.ok) {
    const error = (await response.json().catch(() => ({}))) as { message?: string };
    throw new Error(error.message ?? `요청에 실패했습니다 (${response.status}).`);
  }
}
export async function currentActor(): Promise<Actor | null> {
  if (previewMode) return (await preview()).me();
  const response = await fetch('/api/auth/me', { cache: 'no-store', credentials: 'same-origin' });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error('서버에 연결하지 못했습니다.');
  return (await response.json()) as Actor;
}
export const login = async (email: string, password: string) =>
  previewMode
    ? (await preview()).login(email, password)
    : send('/api/auth/login', { email, password });
export const acceptInvite = async (token: string, name: string, password: string) =>
  previewMode
    ? (await preview()).accept(token, name, password)
    : send('/api/auth/accept', { token, name, password });
export const logout = async () =>
  previewMode ? (await preview()).logout() : send('/api/auth/logout');
/** Lists accounts for the preview-only quick switch. */
export const previewAccounts = async () => (await preview()).accounts();
export const switchPreviewAccount = async (userId: string) => (await preview()).switchTo(userId);
export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : '요청에 실패했습니다.';
