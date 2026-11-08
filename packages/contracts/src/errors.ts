export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface ErrorLogger {
  error(fields: Record<string, unknown>, message: string): void;
  warn?(fields: Record<string, unknown>, message: string): void;
}

export interface ErrorContext {
  event: string;
  [key: string]: unknown;
}

export class OperationFailure extends Error {
  constructor(
    public code: string,
    detail?: unknown,
  ) {
    super(typeof detail === 'string' ? detail : code, { cause: detail });
    this.name = 'OperationFailure';
  }
}

export class ErrorReporter {
  constructor(private logger: () => ErrorLogger) {}

  report(error: unknown, context: ErrorContext, level: 'error' | 'warn' = 'error') {
    const logger = this.logger();
    const write = level === 'warn' && logger.warn ? logger.warn : logger.error;
    write.call(logger, { ...context, err: error }, 'Operation failed');
  }

  handle(context: ErrorContext, recover?: (error: unknown) => Promise<void>) {
    return async (error: unknown): Promise<void> => {
      this.report(error, context);
      if (recover) {
        try {
          await recover(error);
        } catch (recoveryError) {
          this.report(recoveryError, { ...context, event: 'error_handling_failed' });
        }
      }
    };
  }

  requireSuccess(result: { status: string; reason?: string; detail?: unknown }) {
    if (result.status !== 'done')
      throw new OperationFailure(result.reason ?? result.status, result.detail);
  }
}
