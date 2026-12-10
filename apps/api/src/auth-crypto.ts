import { randomBytes, createHash, scrypt as derive, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const scrypt = promisify(derive);
export const token = () => randomBytes(32).toString('base64url');
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export async function passwordHash(password: string) {
  const salt = randomBytes(16).toString('hex');
  const key = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt}:${key.toString('hex')}`;
}
export async function verifyPassword(password: string, encoded: string) {
  if (!/^[0-9a-f]{32}:[0-9a-f]{128}$/.test(encoded)) return false;
  const [salt, key] = encoded.split(':') as [string, string];
  return timingSafeEqual((await scrypt(password, salt, 64)) as Buffer, Buffer.from(key, 'hex'));
}
export const cookieName = 'workspace_session';
export function readCookie(header?: string) {
  const matches = (header ?? '').split(';').map((part) => part.trim()).filter((part) => part.startsWith(`${cookieName}=`));
  const value = matches.length === 1 ? matches[0]?.slice(cookieName.length + 1) : undefined;
  return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined;
}
export function sessionCookie(value: string, secure: boolean, maxAge = 43200) {
  return `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}
// Bounded process-wide throttle; intentionally does not trust forwarded IP headers.
export class LoginThrottle {
  private attempts = new Map<string, { count: number; until: number }>();
  allow(key: string, now = Date.now()) {
    for (const [id, record] of this.attempts) if (record.until <= now) this.attempts.delete(id);
    const old = this.attempts.get(key);
    if (old) return ++old.count <= 10;
    if (this.attempts.size >= 10000) return false;
    this.attempts.set(key, { count: 1, until: now + 60000 });
    return true;
  }
}
