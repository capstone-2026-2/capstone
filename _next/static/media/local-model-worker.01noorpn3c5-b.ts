import {
  AutoModelForCausalLM,
  AutoTokenizer,
  InterruptableStoppingCriteria,
  TextStreamer,
  env,
  type Message,
} from '@huggingface/transformers';
import type { LocalModelEvent, LocalModelRequest } from './local-model.ts';
import { localModels, type LocalModelName } from './local-models.ts';

env.useBrowserCache = false;
env.useWasmCache = false;
const stopping = new InterruptableStoppingCriteria();
const cancelled = new Set<string>();
const files = new Map<string, { loaded: number; total: number }>();
const post = (event: LocalModelEvent) => self.postMessage(event);
let running = '';
let queue = Promise.resolve();
type Loaded = [
  Awaited<ReturnType<typeof AutoTokenizer.from_pretrained>>,
  Awaited<ReturnType<typeof AutoModelForCausalLM.from_pretrained>>,
];
let current: { name: LocalModelName; loading: Promise<Loaded> } | undefined;

async function load(name: LocalModelName) {
  if (current?.name === name) return current.loading;
  const previous = current?.loading;
  current = undefined;
  await previous?.then(([, model]) => model.dispose()).catch(() => undefined);
  const { id } = localModels[name];
  files.clear();
  const loading = Promise.all([
    AutoTokenizer.from_pretrained(id),
    AutoModelForCausalLM.from_pretrained(id, {
      device: 'webgpu',
      dtype: { embed_tokens: 'q4f16', decoder_model_merged: 'q4f16' },
      progress_callback: (info) => {
        if (info.status !== 'progress') return;
        files.set(info.file, { loaded: info.loaded, total: info.total });
        let loaded = 0;
        let total = 0;
        for (const file of files.values()) {
          loaded += file.loaded;
          total += file.total;
        }
        post({ type: 'progress', loaded, total });
      },
    }),
  ]);
  current = { name, loading };
  loading.catch(() => {
    if (current?.loading === loading) current = undefined;
  });
  return loading;
}

async function handle(request: Exclude<LocalModelRequest, { type: 'abort' }>) {
  const [tokenizer, model] = await load(request.model);
  if (request.type === 'load' || cancelled.has(request.id)) return;
  const inputs = tokenizer.apply_chat_template(request.messages as Message[], {
    tools: request.tools,
    add_generation_prompt: true,
    return_dict: true,
  });
  running = request.id;
  stopping.reset();
  await model.generate({
    ...inputs,
    max_new_tokens: 4096,
    min_new_tokens: 1,
    stopping_criteria: stopping,
    streamer: new TextStreamer(tokenizer, {
      skip_prompt: true,
      skip_special_tokens: localModels[request.model].format === 'qwen',
      callback_function: (text) => post({ type: 'text', id: request.id, text }),
    }),
  });
}

self.addEventListener('message', (event: MessageEvent<LocalModelRequest>) => {
  const request = event.data;
  if (request.type === 'abort') {
    cancelled.add(request.id);
    if (running === request.id) stopping.interrupt();
    return;
  }
  queue = queue.then(() =>
    handle(request)
      .then(
        () => post({ type: 'done', id: request.id }),
        (error: unknown) =>
          post({
            type: 'error',
            id: request.id,
            message: error instanceof Error ? error.message : String(error),
          }),
      )
      .finally(() => {
        running = '';
        cancelled.delete(request.id);
      }),
  );
});
