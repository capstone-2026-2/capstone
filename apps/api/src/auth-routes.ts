import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { AppError } from '@workspace/contracts/errors';
import type { Config } from '@workspace/contracts/config';
import type { Actor } from '@workspace/persistence/accounts';
import type { Accounts } from './accounts.js';
import { LoginThrottle, readCookie, sessionCookie } from './auth-crypto.js';

const loginInput = z.object({
  email: z
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
});
const acceptInput = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  name: z.string().trim().min(1).max(100),
  password: z.string().min(12).max(128),
});
export function authRoutes(
  server: FastifyInstance,
  accounts: Accounts,
  config: Config,
  actorFor: (request: FastifyRequest) => Actor,
) {
  const throttle = new LoginThrottle();
  const secure = new URL(config.APP_ORIGIN).protocol === 'https:';
  function limit(request: FastifyRequest) {
    if (!throttle.allow(request.ip))
      throw new AppError(429, 'rate_limited', '요청이 너무 많습니다. 1분 후 다시 시도하십시오.');
  }
  server.post('/api/auth/login', async (request, reply) => {
    limit(request);
    const input = loginInput.parse(request.body);
    const value = await accounts.login(input.email, input.password);
    await accounts.logout(readCookie(request.headers.cookie));
    return reply.header('Set-Cookie', sessionCookie(value, secure)).send({ ok: true });
  });
  server.post('/api/auth/accept', async (request, reply) => {
    limit(request);
    const input = acceptInput.parse(request.body);
    await accounts.accept(input.token, input.name, input.password);
    return reply.code(201).send({ ok: true });
  });
  server.get('/api/auth/me', async (request) => actorFor(request));
  server.post('/api/auth/logout', async (request, reply) => {
    await accounts.logout(readCookie(request.headers.cookie));
    return reply.header('Set-Cookie', sessionCookie('', secure, 0)).send({ ok: true });
  });
}
