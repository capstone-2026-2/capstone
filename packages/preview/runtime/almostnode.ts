import { createContainer } from 'almostnode';
import { Buffer } from 'buffer';
import { networkFetch } from '../src/network.ts';

type File = { path: string; data: string; mtimeMs: number };
const send = globalThis.postMessage.bind(globalThis);
const nativeFetch = globalThis.fetch.bind(globalThis);
let container: ReturnType<typeof createContainer>;
let references: File[] = [];
function path(value: unknown, write = false) {
  if (typeof value !== 'string') throw new Error('파일 경로를 입력하십시오.');
  const parts = (value.startsWith('/') ? value : `/workspace/work/${value}`).split('/');
  const normalized: string[] = [];
  for (const part of parts) {
    if (part === '..') normalized.pop();
    else if (part && part !== '.') normalized.push(part);
  }
  const result = '/' + normalized.join('/');
  if (!result.startsWith('/workspace/') || (write && !result.startsWith('/workspace/work/')))
    throw new Error('작업 폴더의 경로를 지정하십시오.');
  return result;
}
function restore(files: File[]) {
  for (const file of files) {
    const name = path(file.path);
    container.vfs.mkdirSync(name.slice(0, name.lastIndexOf('/')), { recursive: true });
    container.vfs.writeFileSync(name, Buffer.from(file.data, 'base64'));
  }
}
/** Returns the first read-only reference path that a command changed, added, or removed. */
function changedReference() {
  const fs = container.vfs;
  const known = new Map(references.map((file) => [path(file.path), file.data]));
  for (const [name, data] of known)
    if (!fs.existsSync(name) || Buffer.from(fs.readFileSync(name)).toString('base64') !== data)
      return name;
  const visit = (name: string): string | undefined => {
    if (!fs.existsSync(name)) return;
    if (!fs.statSync(name).isDirectory()) return known.has(name) ? undefined : name;
    for (const child of fs.readdirSync(name)) {
      const found = visit(`${name}/${child}`);
      if (found) return found;
    }
  };
  return ['common', 'project', 'skills']
    .map((folder) => visit(`/workspace/${folder}`))
    .find(Boolean);
}
function remove(name: string) {
  const fs = container.vfs;
  if (!fs.existsSync(name)) return;
  if (fs.statSync(name).isDirectory()) {
    for (const child of fs.readdirSync(name)) remove(`${name}/${child}`);
    fs.rmdirSync(name);
  } else fs.unlinkSync(name);
}
function snapshot() {
  const files: File[] = [];
  let bytes = 0;
  const visit = (name: string) => {
    const stat = container.vfs.statSync(name);
    if (stat.isDirectory()) {
      for (const child of container.vfs.readdirSync(name)) visit(`${name}/${child}`);
    } else {
      const data = container.vfs.readFileSync(name);
      bytes += data.length;
      if (data.length > 32 * 1024 * 1024 || bytes > 64 * 1024 * 1024 || files.length >= 1024)
        throw new Error('작업 파일의 크기 또는 개수 제한을 초과했습니다.');
      files.push({
        path: name,
        data: Buffer.from(data).toString('base64'),
        mtimeMs: Number(stat.mtimeMs),
      });
    }
  };
  visit('/workspace/work');
  return [...references, ...files];
}
async function execute(value: { sync?: File[]; name: string; args: Record<string, unknown> }) {
  let output = '';
  let isError = false;
  try {
    if (value.sync) {
      for (const folder of ['common', 'project', 'skills']) remove(`/workspace/${folder}`);
      references = value.sync.filter((file) => !path(file.path).startsWith('/workspace/work/'));
      restore(references);
    } else {
      const args = value.args;
      switch (value.name) {
        case 'bash': {
          if (typeof args.command !== 'string') throw new Error('명령을 입력하십시오.');
          const result = await container.run(args.command, { cwd: '/workspace/work' });
          output = result.stdout + result.stderr;
          isError = result.exitCode !== 0;
          const changed = changedReference();
          if (changed) {
            output += `${output && !output.endsWith('\n') ? '\n' : ''}cannot modify '${changed}': Permission denied\n`;
            isError = true;
          }
          break;
        }
        case 'read':
          output = container.vfs.readFileSync(path(args.path), 'utf8');
          break;
        case 'write': {
          const name = path(args.path, true);
          if (typeof args.content !== 'string') throw new Error('파일 내용을 입력하십시오.');
          container.vfs.mkdirSync(name.slice(0, name.lastIndexOf('/')), { recursive: true });
          container.vfs.writeFileSync(name, args.content);
          break;
        }
        case 'edit': {
          const name = path(args.path, true);
          const text = container.vfs.readFileSync(name, 'utf8');
          if (
            typeof args.oldText !== 'string' ||
            !args.oldText ||
            typeof args.newText !== 'string' ||
            text.split(args.oldText).length !== 2
          )
            throw new Error('원본 텍스트가 정확히 한 번 존재해야 합니다.');
          container.vfs.writeFileSync(name, text.replace(args.oldText, args.newText));
          break;
        }
        case 'mark_final_result':
        case 'register_skill':
          if (!container.vfs.existsSync(path(args.path ?? args.directory, true)))
            throw new Error('파일 또는 폴더가 없습니다.');
          output = 'File verified.';
          break;
        default:
          throw new Error('지원하지 않는 도구입니다.');
      }
    }
  } catch (error) {
    output = error instanceof Error ? error.message : String(error);
    isError = true;
  }
  // Only work files are persisted. Restore reference content after arbitrary shell commands.
  restore(references);
  return { output: output.slice(0, 1_000_000), isError, files: snapshot() };
}
let busy = false;
globalThis.onmessage = async ({ data }) => {
  if (busy) return;
  busy = true;
  try {
    let result: unknown;
    if (data.type === 'init') {
      globalThis.fetch = networkFetch(data.value.allowedOrigins, nativeFetch);
      container = createContainer();
      for (const folder of ['work', 'common', 'project', 'skills'])
        container.vfs.mkdirSync(`/workspace/${folder}`, { recursive: true });
      references = data.value.files.filter(
        (file: File) => !path(file.path).startsWith('/workspace/work/'),
      );
      restore(data.value.files);
      result = null;
    } else if (data.type === 'execute' && container) result = await execute(data.value);
    else throw new Error('실행 환경이 초기화되지 않았습니다.');
    send({ id: data.id, result });
  } catch (error) {
    send({ id: data.id, error: error instanceof Error ? error.message : String(error) });
  } finally {
    busy = false;
  }
};
