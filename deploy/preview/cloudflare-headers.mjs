import { readFile, writeFile } from 'node:fs/promises';
import { URL } from 'node:url';

/** Writes headers.json as a Cloudflare Pages _headers file to the path in the first argument. */
const target = process.argv[2];
if (!target) throw new Error('Specify the _headers file path.');
const rules = JSON.parse(await readFile(new URL('./headers.json', import.meta.url), 'utf8'));
const lines = [];
for (const [path, headers] of Object.entries(rules)) {
  lines.push(path);
  for (const [name, value] of Object.entries(headers)) lines.push(`  ${name}: ${value}`);
}
await writeFile(target, `${lines.join('\n')}\n`);
