import { createHash, timingSafeEqual } from 'node:crypto';
import { Identity } from '../domain/Identity.js';
import { IdentityRepository } from '../application/IdentityAccessService.js';

type DemoIdentity = Identity & { password: string };

const sharedDemoDocuments = ['request-review', 'demo', 'shared-demo'];

export default class DemoIdentityRepository implements IdentityRepository {
  private readonly identities: DemoIdentity[];

  constructor(alicePassword: string, bobPassword: string) {
    if (!alicePassword || !bobPassword) {
      throw new Error('Demo user passwords must be configured.');
    }

    this.identities = [
      {
        id: 'demo-alice',
        username: 'alice',
        password: alicePassword,
        accessibleDocuments: [...sharedDemoDocuments, 'alice-private'],
        accessibleDocumentPrefixes: ['e2e-'],
      },
      {
        id: 'demo-bob',
        username: 'bob',
        password: bobPassword,
        accessibleDocuments: [...sharedDemoDocuments, 'bob-private'],
        accessibleDocumentPrefixes: ['e2e-'],
      },
    ];
  }

  async authenticate(username: string, password: string): Promise<Identity | undefined> {
    const identity = this.identities.find((candidate) => candidate.username === username);
    const passwordMatches = secureEqual(password, identity?.password ?? 'invalid-demo-password');
    return identity && passwordMatches ? withoutPassword(identity) : undefined;
  }

  async findById(id: string): Promise<Identity | undefined> {
    const identity = this.identities.find((candidate) => candidate.id === id);
    return identity ? withoutPassword(identity) : undefined;
  }
}

function withoutPassword(identity: DemoIdentity): Identity {
  return {
    id: identity.id,
    username: identity.username,
    accessibleDocuments: identity.accessibleDocuments,
    ...(identity.accessibleDocumentPrefixes === undefined
      ? {}
      : { accessibleDocumentPrefixes: identity.accessibleDocumentPrefixes }),
  };
}

function secureEqual(actual: string, expected: string): boolean {
  const actualDigest = createHash('sha256').update(actual).digest();
  const expectedDigest = createHash('sha256').update(expected).digest();
  return timingSafeEqual(actualDigest, expectedDigest);
}
