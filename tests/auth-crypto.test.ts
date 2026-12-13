import { describe, it, expect } from 'vitest';
import {
  digest,
  token,
  passwordHash,
  verifyPassword,
  readCookie,
  sessionCookie,
  LoginThrottle,
} from '../apps/api/src/auth-crypto.js';
describe('authentication primitives', () => {
  it('uses unique random tokens and SHA-256 digests', () => {
    const value = token();
    expect(value).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(token()).not.toBe(value);
    expect(digest(value)).toMatch(/^[a-f0-9]{64}$/);
  });
  it('salts hashes, verifies the right password, and rejects invalid hashes', async () => {
    const p = 'unique password example';
    const a = await passwordHash(p);
    const b = await passwordHash(p);
    expect(a).not.toBe(b);
    expect(await verifyPassword(p, a)).toBe(true);
    expect(await verifyPassword('wrong', a)).toBe(false);
    expect(await verifyPassword(p, 'bad')).toBe(false);
  });
  it('parses only a single valid cookie, sets flags and expires on logout', () => {
    const v = token();
    expect(readCookie(`a=b; workspace_session=${v}`)).toBe(v);
    expect(readCookie(`workspace_session=${v}; workspace_session=${v}`)).toBeUndefined();
    expect(readCookie('workspace_session=bad')).toBeUndefined();
    expect(sessionCookie(v, true)).toContain('HttpOnly; SameSite=Strict; Max-Age=43200; Secure');
    expect(sessionCookie('', false, 0)).toContain('Max-Age=0');
  });
  it('limits repeated login attempts and resets after window', () => {
    const limiter = new LoginThrottle();
    for (let i = 0; i < 10; i++) expect(limiter.allow('a', 1)).toBe(true);
    expect(limiter.allow('a', 1)).toBe(false);
    expect(limiter.allow('b', 1)).toBe(true);
    expect(limiter.allow('a', 60001)).toBe(true);
  });
});
