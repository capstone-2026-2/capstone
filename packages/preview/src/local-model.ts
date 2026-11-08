import { reportDownload } from './downloads.ts';
import { toolDefinitions } from './model.ts';
import { localModels, type LocalModelName } from './local-models.ts';
import type { WireMessage } from './types.ts';

export type LocalModelRequest =
  | { type: 'load'; id: string; model: LocalModelName }
  | { type: 'generate'; id: string; model: LocalModelName; messages: unknown[]; tools: unknown[] }
  | { type: 'abort'; id: string };
export type LocalModelEvent =
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'text'; id: string; text: string }
  | { type: 'done'; id: string }
  | { type: 'error'; id: string; message: string };
interface Pending {
  onText: (text: string) => void;
  resolve: () => void;
  reject: (error: Error) => void;
}

let worker: Worker | undefined;
let loaded: { model: LocalModelName; promise: Promise<void> } | undefined;
const pending = new Map<string, Pending>();

function connect() {
  if (worker) return worker;
  if (!('gpu' in navigator))
    throw new Error('이 브라우저는 WebGPU를 지원하지 않습니다. 설정에서 모델 서버를 선택하십시오.');
  const next = new Worker(new URL('./local-model-worker.ts', import.meta.url), { type: 'module' });
  next.onmessage = ({ data }: MessageEvent<LocalModelEvent>) => {
    if (data.type === 'progress') {
      reportDownload({ kind: 'model', status: 'progress', loaded: data.loaded, total: data.total });
      return;
    }
    const call = pending.get(data.id);
    if (!call) return;
    if (data.type === 'text') return call.onText(data.text);
    pending.delete(data.id);
    if (data.type === 'done') call.resolve();
    else call.reject(new Error(`로컬 모델 실행에 실패했습니다. ${data.message}`));
  };
  next.onerror = (event) => {
    event.preventDefault();
    next.terminate();
    worker = undefined;
    for (const call of pending.values())
      call.reject(new Error(`로컬 모델 작업자를 시작하지 못했습니다. ${event.message}`));
    pending.clear();
  };
  worker = next;
  return next;
}
function send(
  request: Exclude<LocalModelRequest, { type: 'abort' }>,
  onText: (text: string) => void = () => {},
) {
  const target = connect();
  return new Promise<void>((resolve, reject) => {
    pending.set(request.id, { onText, resolve, reject });
    target.postMessage(request);
  });
}
/** Downloads the selected local model once and loads it on the GPU. */
export function loadLocalModel(model: LocalModelName) {
  if (loaded?.model === model) return loaded.promise;
  const promise = send({ type: 'load', id: crypto.randomUUID(), model }).then(
    () => reportDownload({ kind: 'model', status: 'done' }),
    (error: unknown) => {
      if (loaded?.promise === promise) loaded = undefined;
      const message = error instanceof Error ? error.message : String(error);
      reportDownload({ kind: 'model', status: 'error', message });
      throw error;
    },
  );
  loaded = { model, promise };
  return promise;
}

const qwenVisible = (raw: string) =>
  raw
    .replace(/<think>[\s\S]*?(<\/think>|$)/g, '')
    .split('<tool_call>')[0]!
    .trim();
const gemmaVisible = (raw: string) =>
  raw
    .replace(/<\|channel>[\s\S]*?(<channel\|>|$)/g, '')
    .split('<|tool_call>')[0]!
    .replace(/<\|[^<>]*>|<[^<>|]*\|>|<(bos|eos|pad)>/g, '')
    .trim();
const quote = '<|"|>';
function gemmaArguments(body: string) {
  const args: Record<string, unknown> = {};
  let rest = body;
  while (rest) {
    const key = /^([^:,{}[\]]+):/.exec(rest);
    if (!key) throw new Error('로컬 모델의 도구 호출 형식이 올바르지 않습니다.');
    rest = rest.slice(key[0].length);
    if (rest.startsWith(quote)) {
      const end = rest.indexOf(quote, quote.length);
      if (end < 0) throw new Error('로컬 모델의 도구 호출 형식이 올바르지 않습니다.');
      args[key[1]!] = rest.slice(quote.length, end);
      rest = rest.slice(end + quote.length);
    } else {
      const end = rest.indexOf(',') < 0 ? rest.length : rest.indexOf(',');
      const text = rest.slice(0, end).trim();
      if (/^[{[]/.test(text))
        throw new Error('로컬 모델의 도구 호출 인자는 문자열이나 숫자만 사용할 수 있습니다.');
      args[key[1]!] = text === 'true' ? true : text === 'false' ? false : Number(text);
      rest = rest.slice(end);
    }
    if (rest.startsWith(',')) rest = rest.slice(1);
    else if (rest) throw new Error('로컬 모델의 도구 호출 형식이 올바르지 않습니다.');
  }
  return args;
}
function gemmaToolCalls(raw: string) {
  const blocks = [...raw.matchAll(/<\|tool_call>call:([^{\s]+)\{([\s\S]*?)\}<tool_call\|>/g)];
  if (blocks.length !== raw.split('<|tool_call>').length - 1)
    throw new Error('로컬 모델의 도구 호출이 완료되지 않았습니다.');
  return blocks.map(([, name, body]) => ({
    id: `local-${crypto.randomUUID()}`,
    type: 'function' as const,
    function: { name: name!, arguments: JSON.stringify(gemmaArguments(body!)) },
  }));
}
function qwenToolCalls(raw: string) {
  const blocks = [...raw.matchAll(/<tool_call>([\s\S]*?)<\/tool_call>/g)];
  if (blocks.length !== raw.split('<tool_call>').length - 1)
    throw new Error('로컬 모델의 도구 호출이 완료되지 않았습니다.');
  return blocks.map(([, body]) => {
    const call = /^\s*<function=([^>\s]+)>([\s\S]*?)<\/function>\s*$/.exec(body!);
    if (!call) throw new Error('로컬 모델의 도구 호출 형식이 올바르지 않습니다.');
    const args = Object.fromEntries(
      [...call[2]!.matchAll(/<parameter=([^>\s]+)>\n?([\s\S]*?)\n?<\/parameter>/g)].map(
        ([, name, value]) => [name, value],
      ),
    );
    return {
      id: `local-${crypto.randomUUID()}`,
      type: 'function' as const,
      function: { name: call[1]!, arguments: JSON.stringify(args) },
    };
  });
}
const templateMessage = (message: WireMessage, index: number, messages: WireMessage[]) => ({
  role: message.role === 'system' && index > 0 ? 'user' : message.role,
  content: message.content ?? '',
  ...(message.tool_call_id
    ? {
        name: messages
          .flatMap((item) => item.tool_calls ?? [])
          .find((call) => call.id === message.tool_call_id)?.function.name,
      }
    : {}),
  ...(message.tool_calls
    ? {
        tool_calls: message.tool_calls.map((call) => ({
          type: 'function',
          function: { name: call.function.name, arguments: JSON.parse(call.function.arguments) },
        })),
      }
    : {}),
});

/** Runs one assistant turn on the local WebGPU model. */
export async function localModelTurn(
  model: LocalModelName,
  messages: WireMessage[],
  signal: AbortSignal,
  onText: (text: string) => Promise<void>,
) {
  await loadLocalModel(model);
  signal.throwIfAborted();
  const gemma = localModels[model].format === 'gemma';
  const visible = gemma ? gemmaVisible : qwenVisible;
  const toolCalls = gemma ? gemmaToolCalls : qwenToolCalls;
  const id = crypto.randomUUID();
  const abort = () => worker?.postMessage({ type: 'abort', id } satisfies LocalModelRequest);
  let raw = '';
  let publishAt = 0;
  let publishing = Promise.resolve();
  signal.addEventListener('abort', abort, { once: true });
  try {
    await send(
      {
        type: 'generate',
        id,
        model,
        messages: messages.map(templateMessage),
        tools: toolDefinitions,
      },
      (text) => {
        raw += text;
        if (Date.now() - publishAt < 100) return;
        publishAt = Date.now();
        const shown = visible(raw);
        publishing = publishing.then(() => onText(shown));
      },
    );
  } finally {
    signal.removeEventListener('abort', abort);
  }
  await publishing;
  signal.throwIfAborted();
  const tool_calls = toolCalls(raw);
  const content = visible(raw);
  await onText(content);
  return {
    role: 'assistant' as const,
    content: content || null,
    ...(tool_calls.length ? { tool_calls } : {}),
  };
}
