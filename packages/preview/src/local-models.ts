export const localModels = {
  'qwen3.5-2b': { id: 'onnx-community/Qwen3.5-2B-ONNX-OPT', format: 'qwen' },
  'gemma4-e2b': { id: 'onnx-community/gemma-4-E2B-it-ONNX', format: 'gemma' },
} as const;
export type LocalModelName = keyof typeof localModels;
export const defaultLocalModel: LocalModelName = 'qwen3.5-2b';
