import { z } from 'zod';
import { PreviewStore, audit, fail } from './store.ts';
import type { PreviewUser, State } from './types.ts';

export interface PreviewAccount {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'member';
}
const email = z
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());
const account = ({ id, email, name, role }: PreviewUser): PreviewAccount => ({
  id,
  email,
  name,
  role,
});
async function sha256(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
const hashPassword = (salt: string, password: string) => sha256(`${salt}:${password}`);
/** Returns a 43-character base64url invite token, the same shape as the server. */
export function inviteToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}
export const inviteDigest = (token: string) => sha256(`invite:${token}`);
const invalid = () => fail('이메일 또는 비밀번호가 올바르지 않습니다.', 'UNAUTHORIZED');
const active = (state: State) => {
  const user = state.team.current ? state.team.users[state.team.current] : undefined;
  return user && !user.disabled ? user : undefined;
};

/** In-memory accounts for the preview team demo. All data is lost when the tab reloads. */
export function previewAuth(store: PreviewStore) {
  return {
    async me(): Promise<PreviewAccount | null> {
      const user = active(await store.read());
      return user ? account(user) : null;
    },
    async login(rawEmail: string, password: string) {
      const address = email.safeParse(rawEmail).data ?? invalid();
      const user = Object.values((await store.read()).team.users).find(
        (row) => row.email === address,
      );
      const hash = await hashPassword(user?.salt ?? 'none', password);
      await store.change((state) => {
        const row = (user && state.team.users[user.id]) || invalid();
        if (row.disabled || row.passwordHash !== hash) invalid();
        state.team.current = row.id;
        audit(state, row.id, 'auth.login', 'ok');
      });
    },
    async accept(token: string, name: string, password: string) {
      const input =
        z
          .object({
            token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
            name: z.string().trim().min(1).max(100),
            password: z.string().min(12).max(128),
          })
          .safeParse({ token: token.trim(), name, password }).data ??
        fail('초대 코드, 이름(1–100자), 비밀번호(12–128자)를 확인하십시오.');
      const digest = await inviteDigest(input.token);
      const salt = crypto.randomUUID();
      const passwordHash = await hashPassword(salt, input.password);
      await store.change((state) => {
        const invite = state.team.invitations[digest];
        if (!invite || invite.used || invite.expiresAt <= Date.now())
          fail('초대 코드가 유효하지 않거나 만료되었습니다.');
        if (Object.values(state.team.users).some((row) => row.email === invite.email))
          fail('이미 등록된 이메일입니다.', 'CONFLICT');
        invite.used = true;
        const id = crypto.randomUUID();
        state.team.users[id] = {
          id,
          email: invite.email,
          name: input.name,
          role: 'member',
          disabled: false,
          salt,
          passwordHash,
          createdAt: new Date().toISOString(),
        };
        audit(state, id, 'auth.accept_invite', 'ok');
      });
    },
    async logout() {
      await store.change((state) => {
        state.team.current = null;
      });
    },
    /** Lists active accounts for the preview-only quick switch button. */
    async accounts(): Promise<PreviewAccount[]> {
      return Object.values((await store.read()).team.users)
        .filter((row) => !row.disabled)
        .map(account);
    },
    /** Signs in as another active account without a password. Preview only. */
    async switchTo(userId: string) {
      await store.change((state) => {
        const row = state.team.users[userId];
        if (!row || row.disabled) fail('사용할 수 없는 계정입니다.', 'FORBIDDEN');
        state.team.current = row.id;
        audit(state, row.id, 'auth.switch', 'ok');
      });
    },
  };
}
