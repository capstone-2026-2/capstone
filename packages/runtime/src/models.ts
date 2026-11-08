import { createModels, createProvider } from '@earendil-works/pi-ai/models';
import * as completions from '@earendil-works/pi-ai/api/openai-completions';
import * as responses from '@earendil-works/pi-ai/api/openai-responses';
import type { Config } from '@workspace/contracts/config';

export function configuredModels(config: Config) {
  const models = createModels({ identity: { attribution: null } });
  const common = {
    id: config.LLM_MODEL_ID,
    name: config.LLM_MODEL_ID,
    provider: 'workspace',
    baseUrl: config.LLM_BASE_URL,
    reasoning: false,
    input: ['text'] as ['text'],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: config.LLM_CONTEXT_WINDOW,
    maxTokens: config.LLM_MAX_OUTPUT_TOKENS,
  };
  const auth = {
    apiKey: {
      name: 'Server configuration',
      resolve: async () => ({
        auth: {
          apiKey: config.LLM_API_KEY || 'local-no-key',
          headers: config.LLM_HEADERS,
          baseUrl: config.LLM_BASE_URL,
        },
      }),
    },
  };
  if (config.LLM_API === 'responses') {
    models.setProvider(
      createProvider({
        id: 'workspace',
        auth,
        models: [{ ...common, api: 'openai-responses' as const }],
        api: responses,
      }),
    );
  } else {
    models.setProvider(
      createProvider({
        id: 'workspace',
        auth,
        models: [
          {
            ...common,
            api: 'openai-completions' as const,
            compat: { supportsDeveloperRole: false, supportsStore: false },
          },
        ],
        api: completions,
      }),
    );
  }
  return models;
}
