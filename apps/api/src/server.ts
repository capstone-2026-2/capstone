import Fastify, { type FastifyError } from 'fastify';
import multipart from '@fastify/multipart';
import { fastifyTRPCPlugin, type FastifyTRPCPluginOptions } from '@trpc/server/adapters/fastify';
import { z } from 'zod';
import { extname, posix } from 'node:path';
import type { Config } from '@workspace/contracts/config';
import type { AgentRuntime } from '@workspace/runtime';
import { AppError } from '@workspace/contracts/errors';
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
export function createServer(runtime: AgentRuntime, config: Config) {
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
  runtime.logger = server.log;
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
    runtime.errors.report(error, fields, status >= 500 ? 'error' : 'warn');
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
  server.register(multipart, {
    limits: { fileSize: config.UPLOAD_MAX_BYTES, files: 1, fields: 0, parts: 1 },
  });
  const trpcOptions: FastifyTRPCPluginOptions<AppRouter> = {
    prefix: '/api/trpc',
    trpcOptions: {
      router: appRouter,
      createContext: () => ({ runtime, config }),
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
        runtime.errors.report(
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
    await runtime.repository.pool.query('SELECT 1');
    return { status: 'ready' };
  });
  server.post('/api/library/files/upload', async (request, reply) => {
    const query = z
      .object({
        projectId: z.uuid().optional(),
        name: libraryFilename.optional(),
        replace: z.enum(['1']).optional(),
      })
      .parse(request.query);
    if (query.projectId) await runtime.library.database.project(query.projectId);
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
