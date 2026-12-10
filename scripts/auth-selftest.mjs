import assert from 'node:assert/strict';
import { token,digest,passwordHash,verifyPassword,readCookie,sessionCookie,LoginThrottle } from '../apps/api/src/auth-crypto.ts';
const a=token();assert.match(a,/^[A-Za-z0-9_-]{43}$/);assert.notEqual(token(),a);assert.match(digest(a),/^[a-f0-9]{64}$/);
const p='a long fixture password';const h=await passwordHash(p);assert.notEqual(h,await passwordHash(p));assert.equal(await verifyPassword(p,h),true);assert.equal(await verifyPassword('wrong',h),false);assert.equal(await verifyPassword(p,'invalid'),false);
assert.equal(readCookie(`a=b; workspace_session=${a}`),a);assert.equal(readCookie(`workspace_session=${a}; workspace_session=${a}`),undefined);assert.equal(readCookie('workspace_session=bad'),undefined);assert.match(sessionCookie(a,true),/HttpOnly; SameSite=Strict; Max-Age=43200; Secure/);assert.match(sessionCookie('',false,0),/Max-Age=0/);
const throttle=new LoginThrottle();for(let n=0;n<10;n++)assert.equal(throttle.allow('test',1),true);assert.equal(throttle.allow('test',1),false);assert.equal(throttle.allow('other',1),true);assert.equal(throttle.allow('test',60001),true);
console.log('PASS: auth token, password, cookie, and throttle (4 groups)');
