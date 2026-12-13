import Fastify, { type FastifyError, type FastifyRequest } from 'fastify';
import multipart from '@fastify/multipart';
import { fastifyTRPCPlugin, type FastifyTRPCPluginOptions } from '@trpc/server/adapters/fastify';
import { z } from 'zod';
import { extname, posix } from 'node:path';
import type { Config } from '@workspace/contracts/config';
import type { RuntimeManager } from './runtime-manager.js';
import type { Accounts } from './accounts.js';
import type { Actor, AuditOutcome } from '@workspace/persistence/accounts';
import { authRoutes } from './auth-routes.js';
import { readCookie } from './auth-crypto.js';
import { AppError, ErrorReporter } from '@workspace/contracts/errors';
import { libraryFilename } from '@workspace/contracts';
import { appRouter, type AppRouter } from './router.js';
import { errorSerializer } from './logging.js';

const paramsSchema = z.object({ id: z.uuid() });
const pathQuery = z.object({
  path: z.string().max(2048).default('.'),
  download: z.enum(['1']).optional(),
});
const imageTypes: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
};
export function createServer(runtimes: RuntimeManager, accounts: Accounts, config: Config) {
  const server = Fastify({
    forceCloseConnections: true,
    logger: {
      level: 'info',
      serializers: { err: errorSerializer(config) },
      redact: [
        'req.headers.authorization',
        'req.headers.cookie',
        'req.body',
        '*.apiKey',
        '*.password',
      ],
    },
    bodyLimit: 1024 * 1024,
    routerOptions: { maxParamLength: 5000 },
  });
  runtimes.logger = server.log;
  const errors = new ErrorReporter(() => server.log);
  const actors = new WeakMap<FastifyRequest, Actor>();
  const publicPaths = new Set(['/healthz', '/readyz', '/api/auth/login', '/api/auth/accept']);
  function actorFor(request: FastifyRequest) {
    const actor = actors.get(request);
    if (!actor) throw new AppError(401, 'unauthorized', '로그인이 필요합니다.');
    return actor;
  }
  const runtimeFor = (request: FastifyRequest) => runtimes.get(actorFor(request).id);
  server.addHook('onRequest', async (request, reply) => {
    if (request.headers.origin && request.headers.origin !== new URL(config.APP_ORIGIN).origin) {
      server.log.warn({ event: 'origin_denied', requestId: request.id }, 'Request origin denied');
      return reply
        .code(403)
        .send({ code: 'origin_denied', message: '허용하지 않은 요청 출처입니다.' });
    }
    if (request.headers['sec-fetch-site'] === 'cross-site') {
      server.log.warn(
        { event: 'origin_denied', requestId: request.id },
        'Cross-site request denied',
      );
      return reply
        .code(403)
        .send({ code: 'origin_denied', message: '외부 사이트의 요청을 허용하지 않습니다.' });
    }
    reply.header('X-Content-Type-Options', 'nosniff').header('Cache-Control', 'no-store');
    const path = request.url.split('?')[0] ?? '';
    if (
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method) &&
      request.headers.origin !== new URL(config.APP_ORIGIN).origin
    )
      return reply
        .code(403)
        .send({ code: 'origin_required', message: '같은 출처의 요청만 허용합니다.' });
    if (publicPaths.has(path)) return;
    const actor = await accounts.actor(readCookie(request.headers.cookie));
    if (!actor)
      return reply.code(401).send({ code: 'unauthorized', message: '로그인이 필요합니다.' });
    actors.set(request, actor);
  });
  const audit = (
    actorId: string | null,
    action: string,
    outcome: AuditOutcome,
    resource?: string,
  ) =>
    accounts.database
      .audit(actorId, action, outcome, resource)
      .catch(errors.handle({ event: 'audit_write_failed' }));
  server.addHook('onResponse', async (request, reply) => {
    const route = request.routeOptions.url ?? 'unknown';
    if (route.startsWith('/api/trpc') || !route.startsWith('/api/')) return;
    if (route === '/api/auth/me') return;
    if (reply.statusCode < 400 && ['/api/auth/login', '/api/auth/accept'].includes(route)) return;
    if (request.method === 'GET' && reply.statusCode < 400) return;
    const outcome = reply.statusCode < 400 ? 'ok' : reply.statusCode < 500 ? 'denied' : 'error';
    const target = paramsSchema.safeParse(request.params);
    await audit(
      actors.get(request)?.id ?? null,
      `${request.method} ${route}`,
      outcome,
      target.success ? target.data.id : undefined,
    );
  });
  server.setErrorHandler<FastifyError>((error, request, reply) => {
    const session = paramsSchema.safeParse(request.params);
    const status =
      error instanceof AppError
        ? error.status
        : error instanceof z.ZodError
          ? 400
          : (error.statusCode ?? 500);
    const fields = {
      event: 'http_failed',
      requestId: request.id,
      method: request.method,
      route: request.routeOptions.url,
      sessionId: session.success ? session.data.id : undefined,
    };
    errors.report(error, fields, status >= 500 ? 'error' : 'warn');
    if (error instanceof AppError)
      return reply.code(error.status).send({ code: error.code, message: error.message });
    if (error instanceof z.ZodError)
      return reply.code(400).send({ code: 'invalid_input', message: '요청 값을 확인하십시오.' });
    if (error.statusCode && error.statusCode < 500)
      return reply.code(error.statusCode).send({
        code: error.code ?? 'invalid_request',
        message: '요청 형식 또는 파일 크기를 확인하십시오.',
      });
    return reply.code(500).send({
      code: 'internal_error',
      message: '서버 작업에 실패했습니다. 연결 설정을 확인하십시오.',
    });
  });
  authRoutes(server, accounts, config, actorFor);
  server.register(multipart, {
    limits: { fileSize: config.UPLOAD_MAX_BYTES, files: 1, fields: 0, parts: 1 },
  });
  const trpcOptions: FastifyTRPCPluginOptions<AppRouter> = {
    prefix: '/api/trpc',
    trpcOptions: {
      router: appRouter,
      createContext: async ({ req }) => {
        const actor = actorFor(req);
        return {
          runtime: await runtimes.get(actor.id),
          config,
          actor,
          accounts,
          runtimes,
          audit: (action: string, outcome: AuditOutcome, resource?: string) =>
            audit(actor.id, action, outcome, resource),
          authorized: async () =>
            (await accounts.actor(readCookie(req.headers.cookie)))?.id === actor.id,
        };
      },
      onError: ({ error, path, input, req }) => {
        const sessionId =
          input &&
          typeof input === 'object' &&
          'sessionId' in input &&
          typeof input.sessionId === 'string'
            ? input.sessionId
            : undefined;
        const fields = {
          event: 'trpc_failed',
          requestId: req.id,
          path,
          sessionId,
          code: error.code,
        };
        errors.report(
          error,
          fields,
          error.code === 'INTERNAL_SERVER_ERROR' || error.code === 'SERVICE_UNAVAILABLE'
            ? 'error'
            : 'warn',
        );
      },
    },
  };
  server.register(fastifyTRPCPlugin, trpcOptions);
  server.get('/healthz', async () => ({ status: 'ok' }));
  server.get('/readyz', async () => {
    await accounts.database.pool.query('SELECT 1');
    return { status: 'ready' };
  });
  server.post('/api/library/files/upload', async (request, reply) => {
    const runtime = await runtimeFor(request);
    const query = z
      .object({
        projectId: z.uuid().optional(),
        name: libraryFilename.optional(),
        replace: z.enum(['1']).optional(),
      })
      .parse(request.query);
    if (query.projectId) await runtime.library.database.ownedProject(query.projectId);
    const file = await request.file();
    if (!file) throw new AppError(400, 'file_required', '업로드할 파일을 선택하십시오.');
    const data = await file.toBuffer();
    if (file.file.truncated)
      throw new AppError(413, 'file_too_large', '파일 크기 제한을 초과했습니다.');
    await runtime.library.save(
      query.projectId ?? null,
      query.name ?? file.filename,
      data,
      query.replace === '1',
    );
    return reply.code(204).send();
  });
  server.get('/api/library/files/:id/content', async (request, reply) => {
    const runtime = await runtimeFor(request);
    const { id } = paramsSchema.parse(request.params);
    const { download } = pathQuery.parse(request.query);
    const { file, data } = await runtime.library.exclusive(async () => {
      const file = await runtime.library.database.file(id);
      return {
        file,
        data: await runtime.library.read(
          file.objectKey,
          download ? config.DOWNLOAD_MAX_BYTES : config.PREVIEW_MAX_BYTES,
        ),
      };
    });
    reply.header('Content-Security-Policy', "default-src 'none'; sandbox");
    if (download)
      reply.header(
        'Content-Disposition',
        `attachment; filename="download"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      );
    reply.type(
      download
        ? 'application/octet-stream'
        : (imageTypes[extname(file.name).toLowerCase()] ?? 'text/plain; charset=utf-8'),
    );
    return reply.send(data);
  });
  server.get('/api/sessions/:id/files/content', async (request, reply) => {
    const runtime = await runtimeFor(request);
    const { id } = paramsSchema.parse(request.params);
    const { path, download } = pathQuery.parse(request.query);
    const data = await runtime.sessionOperation(id, (session) =>
      runtime.sandbox.read(
        session,
        path,
        download ? config.DOWNLOAD_MAX_BYTES : config.PREVIEW_MAX_BYTES,
      ),
    );
    const name = posix.basename(path).replace(/[\r\n\0]/g, '_');
    const mime = imageTypes[extname(path).toLowerCase()];
    reply.header('Content-Security-Policy', "default-src 'none'; sandbox");
    if (download)
      reply.header(
        'Content-Disposition',
        `attachment; filename="download"; filename*=UTF-8''${encodeURIComponent(name)}`,
      );
    reply.type(download ? 'application/octet-stream' : (mime ?? 'text/plain; charset=utf-8'));
    return reply.send(data);
  });
  server.post('/api/sessions/:id/files/upload', async (request, reply) => {
    const runtime = await runtimeFor(request);
    const { id } = paramsSchema.parse(request.params);
    const query = pathQuery.parse(request.query);
    await runtime.repository.owned(id);
    const file = await request.file();
    if (!file) throw new AppError(400, 'file_required', '업로드할 파일을 선택하십시오.');
    const data = await file.toBuffer();
    if (file.file.truncated)
      throw new AppError(413, 'file_too_large', '파일 크기 제한을 초과했습니다.');
    await runtime.upload(id, query.path, file.filename, data);
    return reply.code(204).send();
  });
  return server;
}
