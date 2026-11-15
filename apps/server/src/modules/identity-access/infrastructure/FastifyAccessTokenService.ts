import type { FastifyInstance } from 'fastify';
import { AccessTokenClaims, AccessTokenService } from '../application/IdentityAccessService.js';
import { IdentitySummary } from '../domain/Identity.js';

type JwtClaims = { sub?: unknown; username?: unknown };

export default class FastifyAccessTokenService implements AccessTokenService {
  constructor(private readonly getJwt: () => FastifyInstance['jwt']) {}

  issue(identity: IdentitySummary): string {
    return this.getJwt().sign({ username: identity.username }, { sub: identity.id });
  }

  verify(token: string): AccessTokenClaims {
    const claims = this.getJwt().verify<JwtClaims>(token);
    if (typeof claims.sub !== 'string' || typeof claims.username !== 'string') {
      throw new Error('The access token is missing required identity claims.');
    }

    return { subject: claims.sub, username: claims.username };
  }
}
