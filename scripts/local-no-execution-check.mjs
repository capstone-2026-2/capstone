import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { adminClient, base } from './http-client.mjs';
if (base !== 'http://127.0.0.1:4400' || process.env.TEAM_LOCAL_TEST !== '1') throw new Error('Local test only');
const admin = await adminClient();
const session = await admin.createSession(null, 'Local execution denial test');
try {
  const response = await admin.rpcRaw('sessions.submit', {sessionId:session.id,requestId:randomUUID(),text:'test only',skillIds:[]},true);
  assert.equal(response.status,503);
  const snapshot = await admin.rpc('sessions.snapshot',{sessionId:session.id});
  assert.equal(snapshot.queue.length,0);
  console.log('PASS: AI submission rejected before queue insertion');
} finally { await admin.rpc('sessions.delete',{sessionId:session.id},true); }
