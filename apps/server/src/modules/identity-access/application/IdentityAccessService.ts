import { canAccessDocument, Identity, IdentitySummary } from '../domain/Identity.js';

export type AccessTokenClaims = { subject: string; username: string };

export interface IdentityRepository {
  authenticate(username: string, password: string): Promise<Identity | undefined>;
  findById(id: string): Promise<Identity | undefined>;
}

export interface AccessTokenService {
  issue(identity: IdentitySummary): string;
  verify(token: string): AccessTokenClaims;
}

export class IdentityAccessError extends Error {
  constructor(readonly reason: 'invalid-credentials' | 'invalid-token' | 'document-forbidden') {
    super(reason);
    this.name = 'IdentityAccessError';
  }
}

export default class IdentityAccessService {
  constructor(
    private readonly identities: IdentityRepository,
    private readonly tokens: AccessTokenService,
  ) {}

  async login(username: string, password: string): Promise<{
    accessToken: string;
    expiresInSeconds: number;
    user: IdentitySummary;
  }> {
    const identity = await this.identities.authenticate(username, password);
    if (!identity) throw new IdentityAccessError('invalid-credentials');

    const user = { id: identity.id, username: identity.username };
    return {
      accessToken: this.tokens.issue(user),
      expiresInSeconds: 900,
      user,
    };
  }

  async authorizeDocument(token: string, documentName: string): Promise<IdentitySummary> {
    let claims: AccessTokenClaims;
    try {
      claims = this.tokens.verify(token);
    } catch {
      throw new IdentityAccessError('invalid-token');
    }

    const identity = await this.identities.findById(claims.subject);
    if (!identity || identity.username !== claims.username) {
      throw new IdentityAccessError('invalid-token');
    }
    if (!canAccessDocument(identity, documentName)) {
      throw new IdentityAccessError('document-forbidden');
    }

    return { id: identity.id, username: identity.username };
  }
}
