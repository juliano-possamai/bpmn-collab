import assert from 'node:assert/strict';
import test from 'node:test';
import Fastify from 'fastify';
import fastifyJwt from '@fastify/jwt';
import FastifyAccessTokenService from './FastifyAccessTokenService.js';

test('issues signed identity tokens and rejects expired tokens', async () => {
  const app = Fastify();
  const issuer = 'bpmn-collab-test';
  const audience = 'bpmn-collab-test';
  await app.register(fastifyJwt, {
    secret: 'a-test-signing-secret-that-is-long-enough',
    sign: { algorithm: 'HS256', expiresIn: 900, iss: issuer, aud: audience },
    verify: { algorithms: ['HS256'], allowedIss: issuer, allowedAud: audience },
  });
  await app.ready();

  const tokens = new FastifyAccessTokenService(() => app.jwt);
  const token = tokens.issue({ id: 'user-1', username: 'alice' });
  assert.deepEqual(tokens.verify(token), { subject: 'user-1', username: 'alice' });

  const expiredToken = app.jwt.sign({ username: 'alice' }, {
    sub: 'user-1',
    expiresIn: -1,
  });
  assert.throws(() => tokens.verify(expiredToken));

  await app.close();
});
