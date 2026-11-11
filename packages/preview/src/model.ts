import { z } from 'zod';
import type { ModelSettings, WireMessage } from './types.ts';

export const toolDefinitions = [
  [
    'bash',
    'Run a shell command in /workspace/work using only commands supported by the selected sandbox. Unsupported commands return errors; never switch runtimes.',
    { command: { type: 'string' } },
    ['command'],
  ],
  ['read', 'Read a UTF-8 file.', { path: { type: 'string' } }, ['path']],
  [
    'write',
    'Write a UTF-8 file in /workspace/work.',
    { path: { type: 'string' }, content: { type: 'string' } },
    ['path', 'content'],
  ],
  [
    'edit',
    'Replace one exact occurrence in a UTF-8 file.',
    { path: { type: 'string' }, oldText: { type: 'string' }, newText: { type: 'string' } },
    ['path', 'oldText', 'newText'],
  ],
  [
    'mark_final_result',
    'Show a completed file in /workspace/work to the user.',
    { path: { type: 'string' }, title: { type: 'string' } },
    ['path', 'title'],
  ],
  [
    'register_skill',
    'Register a skill directory in the personal skill library.',
    { directory: { type: 'string' } },
    ['directory'],
  ],
].map(([name, description, properties, required]) => ({
  type: 'function',
  function: {
    name,
    description,
    parameters: { type: 'object', properties, required, additionalProperties: false },
  },
}));
const deltaSchema = z.object({
  choices: z.array(
    z.object({
      finish_reason: z.string().nullable().optional(),
      delta: z.object({
        content: z.string().nullable().optional(),
        tool_calls: z
          .array(
            z.object({
              index: z.number().int().min(0).max(100),
              id: z.string().optional(),
              function: z
                .object({ name: z.string().optional(), arguments: z.string().optional() })
                .optional(),
            }),
          )
          .optional(),
      }),
    }),
  ),
});
export async function modelTurn(
  settings: ModelSettings,
  messages: WireMessage[],
  signal: AbortSignal,
  onText: (text: string) => Promise<void>,
) {
  if (!settings.baseUrl || !settings.model)
    throw new Error('설정의 프리뷰 탭에서 모델 서버 주소와 모델을 저장하십시오.');
  const response = await fetch(`${settings.baseUrl}/chat/completions`, {
    method: 'POST',
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.any([signal, AbortSignal.timeout(120_000)]),
    headers: {
      'Content-Type': 'application/json',
      ...(settings.apiKey ? { Authorization: `Bearer ${settings.apiKey}` } : {}),
    },
    body: JSON.stringify({ model: settings.model, messages, tools: toolDefinitions, stream: true }),
  });
  if (!response.ok || !response.body)
    throw new Error(
      `모델 서버 요청에 실패했습니다 (HTTP ${response.status}). 주소·키·CORS 설정을 확인하십시오.`,
    );
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let text = '';
  let finished = false;
  let finishReason = '';
  let publishAt = 0;
  const calls = new Map<
    number,
    { id: string; type: 'function'; function: { name: string; arguments: string } }
  >();
  function consume(block: string) {
    const data = block
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trimStart())
      .join('\n');
    if (!data) return;
    if (data === '[DONE]') {
      finished = true;
      return;
    }
    const chunk = deltaSchema.parse(JSON.parse(data));
    const choice = chunk.choices[0];
    if (!choice) return;
    if (choice.finish_reason) finishReason = choice.finish_reason;
    text += choice.delta.content ?? '';
    for (const delta of choice.delta.tool_calls ?? []) {
      const call = calls.get(delta.index) ?? {
        id: '',
        type: 'function' as const,
        function: { name: '', arguments: '' },
      };
      if (delta.id) call.id = delta.id;
      call.function.name += delta.function?.name ?? '';
      call.function.arguments += delta.function?.arguments ?? '';
      if (call.function.arguments.length > 100_000)
        throw new Error('모델 도구 인자가 크기 제한을 초과했습니다.');
      calls.set(delta.index, call);
    }
    if (text.length > 1_000_000) throw new Error('모델 응답이 크기 제한을 초과했습니다.');
  }
  try {
    while (!finished) {
      const { value, done } = await reader.read();
      buffer = (buffer + decoder.decode(value, { stream: !done })).replace(/\r\n/g, '\n');
      if (buffer.length > 2_000_000) throw new Error('모델 스트림이 크기 제한을 초과했습니다.');
      let boundary: number;
      while ((boundary = buffer.indexOf('\n\n')) >= 0) {
        consume(buffer.slice(0, boundary));
        buffer = buffer.slice(boundary + 2);
      }
      if (Date.now() - publishAt > 100) {
        await onText(text);
        publishAt = Date.now();
      }
      if (done) {
        if (buffer.trim()) consume(buffer);
        break;
      }
    }
    if (!finished && !finishReason) throw new Error('모델 응답 연결이 중단되었습니다.');
    if (finishReason && !['stop', 'tool_calls'].includes(finishReason))
      throw new Error(`모델 응답이 완료되지 않았습니다 (${finishReason}).`);
    const tool_calls = [...calls.entries()].sort(([a], [b]) => a - b).map(([, call]) => call);
    if (tool_calls.some((call) => !call.id || !call.function.name))
      throw new Error('모델의 도구 호출 형식이 올바르지 않습니다.');
    await onText(text);
    return {
      role: 'assistant' as const,
      content: text || null,
      ...(tool_calls.length ? { tool_calls } : {}),
    };
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
