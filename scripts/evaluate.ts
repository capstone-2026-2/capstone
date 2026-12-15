import { setTimeout as sleep } from 'node:timers/promises';
import { randomUUID } from 'node:crypto';
import type { Snapshot } from '@workspace/contracts';
import { adminClient } from './client.js';

const admin = await adminClient();
const { model } = await admin.rpc<{ model: string }>('configuration');
const timeoutMs = Number(process.env.EVAL_TIMEOUT_MS ?? 600_000);
const repeat = Math.max(1, Math.min(10, Number(process.env.EVAL_REPEAT ?? 1)));
const fixtures = {
  'sales.csv': 'month,amount\nJan,100\nFeb,150\nJan,50\n',
  'notes.txt': 'Synthetic evaluation document.',
};
const text = (data: Buffer) => data.toString().replaceAll('\r', '').trim();
const tasks = [
  {
    name: 'CSV cleanup',
    file: 'summary.csv',
    prompt:
      'Read /workspace/project/sales.csv. Group by month and sum amounts. Create /workspace/work/results/summary.csv with exact header month,total and rows Jan,150 and Feb,150 (either order). Mark it as a final result.',
    valid: (data: Buffer) => {
      const rows = text(data).split('\n');
      return (
        rows[0] === 'month,total' &&
        rows.length === 3 &&
        rows.includes('Jan,150') &&
        rows.includes('Feb,150')
      );
    },
  },
  {
    name: 'Table summary',
    file: 'totals.txt',
    prompt:
      'Read /workspace/project/sales.csv. Write /workspace/work/results/totals.txt containing exactly TOTAL=300 on the first line and ROWS=3 on the second line. Mark it as a final result.',
    valid: (data: Buffer) => text(data) === 'TOTAL=300\nROWS=3',
  },
  {
    name: 'Chart',
    file: 'chart.png',
    prompt:
      'Read /workspace/project/sales.csv, total each month, and draw a PNG bar chart at /workspace/work/results/chart.png. Mark it as a final result.',
    valid: (data: Buffer) =>
      data.length > 100 &&
      data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
  },
  {
    name: 'Document conversion',
    file: 'notes.html',
    prompt:
      'Convert /workspace/project/notes.txt to a valid HTML document at /workspace/work/results/notes.html that contains its sentence unchanged. Mark it as a final result.',
    valid: (data: Buffer) =>
      /<html[\s>]/i.test(data.toString()) &&
      data.toString().includes('Synthetic evaluation document.'),
  },
];

async function finished(sessionId: string, requestId: string, start: number) {
  while (Date.now() - start < timeoutMs) {
    const snapshot = await admin.rpc<Snapshot>('sessions.snapshot', { sessionId });
    const { status } = snapshot.session;
    if (['error', 'interrupted', 'paused'].includes(status)) return { reason: status, snapshot };
    if (status === 'idle' && !snapshot.queue.some((item) => item.id === requestId))
      return { reason: 'idle', snapshot };
    await sleep(1500);
  }
  return { reason: 'timeout', snapshot: undefined };
}

async function download(path: string) {
  const response = await admin.raw(path);
  return response.ok ? Buffer.from(await response.arrayBuffer()) : undefined;
}

async function run(projectId: string, round: number, task: (typeof tasks)[number]) {
  const start = Date.now();
  const session = await admin.createSession(projectId, `Evaluation ${round}: ${task.name}`);
  try {
    const request = await admin.submit(session.id, task.prompt);
    const { reason, snapshot } = await finished(session.id, request.id, start);
    const result = {
      model,
      round,
      task: task.name,
      success: false,
      reason,
      elapsedMs: 0,
      toolCalls: snapshot?.tools.length ?? 0,
    };
    if (reason === 'idle') {
      const artifacts = await admin.rpc<{ path: string }[]>('files.artifacts', {
        sessionId: session.id,
      });
      const path = `work/results/${task.file}`;
      const output = artifacts.some((artifact) => artifact.path === path)
        ? await download(
            `/api/sessions/${session.id}/files/content?${new URLSearchParams({ path, download: '1' })}`,
          )
        : undefined;
      result.success = output !== undefined && task.valid(output);
      result.reason =
        output === undefined ? 'missing final result' : result.success ? 'valid' : 'invalid output';
    }
    return { ...result, elapsedMs: Date.now() - start };
  } finally {
    await admin.rpcRaw('sessions.delete', { sessionId: session.id }, true);
  }
}

const project = await admin.createProject(`evaluation-${randomUUID()}`);
const results = [];
try {
  for (const [name, body] of Object.entries(fixtures)) {
    const response = await admin.upload(project.id, name, body);
    if (!response.ok) throw new Error(`Fixture upload failed: ${response.status}`);
  }
  for (let round = 1; round <= repeat; round++)
    for (const task of tasks) {
      const result = await run(project.id, round, task).catch((error: unknown) => ({
        model,
        round,
        task: task.name,
        success: false,
        reason: String(error),
        elapsedMs: 0,
        toolCalls: 0,
      }));
      console.error(result);
      results.push(result);
    }
} finally {
  await admin.rpcRaw('projects.delete', { projectId: project.id }, true);
}
const successRate = results.filter((result) => result.success).length / results.length;
console.log(
  JSON.stringify({ runAt: new Date().toISOString(), model, repeat, successRate, results }, null, 2),
);
if (successRate < 1) process.exitCode = 1;
