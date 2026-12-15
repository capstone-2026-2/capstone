import { readFile } from 'node:fs/promises';

const header = 'participant,q1,q2,q3,q4,q5,q6,q7,q8,q9,q10';

/** Standard SUS score (0–100) from ten answers on a 1–5 scale. */
export function score(answers: number[]) {
  if (answers.length !== 10 || answers.some((n) => !Number.isInteger(n) || n < 1 || n > 5))
    throw new Error('SUS needs 10 integer answers from 1 to 5');
  return answers.reduce((sum, n, i) => sum + (i % 2 === 0 ? n - 1 : 5 - n), 0) * 2.5;
}

const path = process.argv[2];
if (!path) {
  console.error(`Usage: sus.ts responses.csv (header: ${header})`);
  process.exitCode = 1;
} else {
  const [first, ...rows] = (await readFile(path, 'utf8')).trim().split(/\r?\n/);
  if (first?.replace(/^\uFEFF/, '') !== header) throw new Error(`Header must be ${header}`);
  const seen = new Set<string>();
  const participants = rows.filter(Boolean).map((row) => {
    const [participant, ...answers] = row.split(',');
    if (!participant || seen.has(participant))
      throw new Error(`Missing or duplicate participant: ${participant}`);
    seen.add(participant);
    return { participant, score: score(answers.map(Number)) };
  });
  const mean = participants.length
    ? participants.reduce((sum, p) => sum + p.score, 0) / participants.length
    : null;
  console.log(JSON.stringify({ n: participants.length, mean, participants }, null, 2));
}
