import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, rm, writeFile } from 'node:fs/promises';
import type { Snapshot } from '@workspace/contracts';
import { adminClient } from './client.js';

const state = 'recovery-fixture.json';
const prompt =
  'Use one shell tool call to run: mkdir -p /workspace/work/results; printf "once\\n" >> /workspace/work/results/recovery.txt; sleep 45. Do not repeat this command. Then mark recovery.txt as a final result.';
const admin = await adminClient();
const mode = process.argv[2];

if (mode === 'start') {
  const project = await admin.createProject(`recovery-${randomUUID()}`);
  const session = await admin.createSession(project.id, 'Recovery canary');
  const requestId = randomUUID();
  const first = await admin.submit(session.id, prompt, requestId);
  const duplicate = await admin.submit(session.id, prompt, requestId);
  assert.equal(duplicate.id, first.id, 'The same request ID must return the same request');
  await writeFile(state, JSON.stringify({ projectId: project.id, sessionId: session.id }));
  console.error(
    'Duplicate submission returned the same request. Kill the API while the tool runs.',
  );
} else if (mode === 'inspect') {
  const { sessionId } = JSON.parse(await readFile(state, 'utf8'));
  const snapshot = await admin.rpc<Snapshot>('sessions.snapshot', { sessionId });
  const canary = await admin.raw(
    `/api/sessions/${sessionId}/files/content?path=work%2Fresults%2Frecovery.txt`,
  );
  const lines = canary.ok ? (await canary.text()).trim().split(/\r?\n/).length : null;
  const report = {
    sessionStatus: snapshot.session.status,
    tools: snapshot.tools.map((tool) => ({ name: tool.name, status: tool.status })),
    canaryLines: lines,
    executedOnce: lines === 1,
  };
  console.log(JSON.stringify(report, null, 2));
  if (!report.executedOnce) process.exitCode = 1;
} else if (mode === 'cleanup') {
  const { projectId } = JSON.parse(await readFile(state, 'utf8'));
  await admin.rpc('projects.delete', { projectId }, true);
  await rm(state);
} else {
  console.error('Usage: recovery-check.ts start | inspect | cleanup');
  process.exitCode = 1;
}
