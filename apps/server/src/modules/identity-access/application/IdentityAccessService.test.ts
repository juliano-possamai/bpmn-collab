import assert from 'node:assert/strict';
import test from 'node:test';
import IdentityAccessService, {
  AccessTokenClaims,
  AccessTokenService,
  IdentityAccessError,
  IdentityRepository,
} from './IdentityAccessService.js';
import { Identity } from '../domain/Identity.js';

const alice: Identity = {
  id: 'alice',
  username: 'alice',
  accessibleDocuments: ['shared', 'alice-private'],
};
const bob: Identity = {
  id: 'bob',
  username: 'bob',
  accessibleDocuments: ['shared'],
};

class InMemoryIdentityRepository implements IdentityRepository {
  async authenticate(username: string, password: string): Promise<Identity | undefined> {
    return [alice, bob].find((identity) => identity.username === username && password === 'secret');
  }

  async findById(id: string): Promise<Identity | undefined> {
    return [alice, bob].find((identity) => identity.id === id);
  }
}

class TestAccessTokenService implements AccessTokenService {
  issue(identity: { id: string; username: string }): string {
    return `${identity.id}:${identity.username}`;
  }

  verify(token: string): AccessTokenClaims {
    const [subject, username] = token.split(':');
    if (!subject || !username) throw new Error('Invalid token.');
    return { subject, username };
  }
}

test('authorizes a user for a permitted document and rejects a private document', async () => {
  const service = new IdentityAccessService(new InMemoryIdentityRepository(), new TestAccessTokenService());
  const login = await service.login('alice', 'secret');

  assert.deepEqual(await service.authorizeDocument(login.accessToken, 'alice-private'), {
    id: 'alice',
    username: 'alice',
  });
  await assert.rejects(
    service.authorizeDocument('bob:bob', 'alice-private'),
    (error: unknown) => error instanceof IdentityAccessError && error.reason === 'document-forbidden',
  );
});

test('rejects invalid credentials and malformed tokens', async () => {
  const service = new IdentityAccessService(new InMemoryIdentityRepository(), new TestAccessTokenService());

  await assert.rejects(
    service.login('alice', 'wrong'),
    (error: unknown) => error instanceof IdentityAccessError && error.reason === 'invalid-credentials',
  );
  await assert.rejects(
    service.authorizeDocument('not-a-token', 'shared'),
    (error: unknown) => error instanceof IdentityAccessError && error.reason === 'invalid-token',
  );
});
