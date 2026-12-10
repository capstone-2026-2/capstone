import type { Config } from '@workspace/contracts/config';

export function errorSerializer(config: Config) {
  const secrets = [
    config.DATABASE_URL,
    config.BOOTSTRAP_ADMIN_PASSWORD,
    config.LLM_API_KEY,
    config.S3_ACCESS_KEY,
    config.S3_SECRET_KEY,
    ...Object.values(config.LLM_HEADERS),
  ];
  const password = new URL(config.DATABASE_URL).password;
  if (password) {
    secrets.push(password);
    try {
      secrets.push(decodeURIComponent(password));
    } catch {
      // A literal percent sign is allowed in URL passwords.
    }
  }
  const scrub = (text: string) => {
    for (const secret of secrets.filter(Boolean)) text = text.split(secret).join('[REDACTED]');
    return text.replace(/(Bearer\s+)\S+/gi, '$1[REDACTED]');
  };
  function serialize(
    error: unknown,
    depth = 0,
  ): { type: string; message: string; stack: string; [key: string]: unknown } {
    if (!error || typeof error !== 'object')
      return {
        type: typeof error,
        message: typeof error === 'string' ? scrub(error) : 'Non-Error thrown',
        stack: '',
      };
    // Allowlist diagnostic fields: provider errors can also carry headers and request bodies.
    return {
      type: error instanceof Error ? error.name : 'Object',
      message:
        'message' in error && typeof error.message === 'string'
          ? scrub(error.message)
          : 'Non-Error thrown',
      stack: error instanceof Error && error.stack ? scrub(error.stack) : '',
      code: 'code' in error && typeof error.code === 'string' ? scrub(error.code) : undefined,
      cause:
        'cause' in error && error.cause !== undefined && depth < 5
          ? serialize(error.cause, depth + 1)
          : undefined,
      errors:
        error instanceof AggregateError && depth < 5
          ? error.errors.map((item: unknown) => serialize(item, depth + 1))
          : undefined,
    };
  }
  return (error: unknown) => serialize(error);
}
