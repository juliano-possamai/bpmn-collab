import type { FastifyInstance } from 'fastify';
import IdentityAccessService, { IdentityAccessError } from '../application/IdentityAccessService.js';

type LoginBody = { username: string; password: string };

export default function registerIdentityAccessRoutes(
  app: FastifyInstance,
  identityAccess: IdentityAccessService,
): void {
  app.post<{ Body: LoginBody }>('/auth/login', {
    schema: {
      body: {
        type: 'object',
        required: ['username', 'password'],
        additionalProperties: false,
        properties: {
          username: { type: 'string', minLength: 1, maxLength: 80 },
          password: { type: 'string', minLength: 1, maxLength: 256 },
        },
      },
    },
  }, async (request, reply) => {
    try {
      return await identityAccess.login(request.body.username, request.body.password);
    } catch (error) {
      if (error instanceof IdentityAccessError && error.reason === 'invalid-credentials') {
        return reply.code(401).send({ error: 'Invalid username or password.' });
      }
      throw error;
    }
  });
}
