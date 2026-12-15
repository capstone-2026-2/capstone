import { z } from 'zod';

const integer = (fallback: number, max: number) =>
  z.coerce.number().int().positive().max(max).default(fallback);
const schema = z.object({
  DATABASE_URL: z.string().url(),
  PORT: integer(4000, 65535),
  HOST: z.string().default('0.0.0.0'),
  APP_ORIGIN: z.url().default('http://localhost:3000'),
  BOOTSTRAP_ADMIN_EMAIL: z.string().default(''),
  BOOTSTRAP_ADMIN_PASSWORD: z.string().default(''),
  DEFAULT_USER_ID: z.uuid().default('00000000-0000-4000-8000-000000000001'),
  DEFAULT_WORKSPACE_ID: z.uuid().default('00000000-0000-4000-8000-000000000002'),
  LLM_BASE_URL: z.url(),
  LLM_API_KEY: z.string().default(''),
  LLM_MODEL_ID: z.string().min(1),
  LLM_API: z.enum(['chat-completions', 'responses']).default('chat-completions'),
  LLM_HEADERS: z
    .string()
    .default('{}')
    .transform((value, ctx) => {
      try {
        return z.record(z.string(), z.string()).parse(JSON.parse(value));
      } catch {
        ctx.addIssue({
          code: 'custom',
          message: 'LLM_HEADERS must be a JSON object of string values',
        });
        return z.NEVER;
      }
    }),
  LLM_CONTEXT_WINDOW: integer(128000, 10_000_000),
  LLM_MAX_OUTPUT_TOKENS: integer(8192, 1_000_000),
  LLM_TIMEOUT_MS: integer(120000, 3_600_000),
  LLM_MAX_RETRIES: z.coerce.number().int().min(0).max(10).default(2),
  OPENSHELL_BIN: z.string().default('openshell'),
  OPENSHELL_GATEWAY_URL: z.url().default('http://openshell:8080'),
  OPENSHELL_SANDBOX_IMAGE: z.string().default('ai-workspace-sandbox:local'),
  OPENSHELL_POLICY_PATH: z.string().default('/app/deploy/openshell/policy.yaml'),
  SANDBOX_STATE_DIR: z.string().default('/data/api'),
  S3_ENDPOINT: z.url().default('http://versitygw:7070'),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/)
    .default('workspace-files'),
  S3_ACCESS_KEY: z.string().default(''),
  S3_SECRET_KEY: z.string().default(''),
  TOOL_TIMEOUT_SECONDS: integer(300, 3600),
  MAX_CONCURRENT_SESSIONS: integer(4, 8),
  UPLOAD_MAX_BYTES: integer(20 * 1024 * 1024, 100 * 1024 * 1024),
  PREVIEW_MAX_BYTES: integer(2 * 1024 * 1024, 10 * 1024 * 1024),
  DOWNLOAD_MAX_BYTES: integer(50 * 1024 * 1024, 256 * 1024 * 1024),
});
export type Config = z.infer<typeof schema>;
export function parseConfig(env: NodeJS.ProcessEnv): Config {
  const result = schema.safeParse(env);
  if (!result.success)
    throw new Error(
      `Invalid configuration: ${result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`,
    );
  if (result.data.LLM_MAX_OUTPUT_TOKENS > result.data.LLM_CONTEXT_WINDOW)
    throw new Error('LLM_MAX_OUTPUT_TOKENS exceeds LLM_CONTEXT_WINDOW');
  return result.data;
}
