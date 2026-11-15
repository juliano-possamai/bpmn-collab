import Fastify from 'fastify';
import fastifyJwt from '@fastify/jwt';
import { MongoClient } from 'mongodb';
import CollaborationWebSocketServer from './modules/collaboration/infrastructure/CollaborationWebSocketServer.js';
import MongoYjsSnapshotStore from './modules/collaboration/infrastructure/MongoYjsSnapshotStore.js';
import IdentityAccessService from './modules/identity-access/application/IdentityAccessService.js';
import DemoIdentityRepository from './modules/identity-access/infrastructure/DemoIdentityRepository.js';
import FastifyAccessTokenService from './modules/identity-access/infrastructure/FastifyAccessTokenService.js';
import registerIdentityAccessRoutes from './modules/identity-access/presentation/IdentityAccessRoutes.js';

const port = Number(process.env.PORT ?? 3000);
const collaborationPort = Number(process.env.COLLABORATION_PORT ?? 1234);
const mongoUrl = process.env.MONGODB_URI ?? 'mongodb://localhost:27017';
const jwtSecret = process.env.JWT_SECRET ?? '';
if (Buffer.byteLength(jwtSecret) < 32) {
  throw new Error('JWT_SECRET must be set to at least 32 bytes.');
}

const mongoClient = new MongoClient(mongoUrl, { serverSelectionTimeoutMS: 1500 });
const databaseName = process.env.MONGODB_DATABASE ?? 'bpmn_collab';
const app = Fastify({ logger: true });
app.register(fastifyJwt, {
  secret: jwtSecret,
  sign: {
    algorithm: 'HS256',
    expiresIn: 900,
    iss: process.env.JWT_ISSUER ?? 'bpmn-collab',
    aud: process.env.JWT_AUDIENCE ?? 'bpmn-collab',
  },
  verify: {
    algorithms: ['HS256'],
    allowedIss: process.env.JWT_ISSUER ?? 'bpmn-collab',
    allowedAud: process.env.JWT_AUDIENCE ?? 'bpmn-collab',
  },
});

const identityAccess = new IdentityAccessService(
  new DemoIdentityRepository(
    process.env.DEMO_ALICE_PASSWORD ?? '',
    process.env.DEMO_BOB_PASSWORD ?? '',
  ),
  new FastifyAccessTokenService(() => app.jwt),
);
registerIdentityAccessRoutes(app, identityAccess);

const collaborationServer = new CollaborationWebSocketServer(
  collaborationPort,
  identityAccess,
  new MongoYjsSnapshotStore(mongoClient.db(databaseName).collection('yjs_snapshots')),
  (documentName) => app.log.warn({ documentName }, 'WebSocket authentication or document access denied.'),
  (documentName, error) => app.log.error({ documentName, err: error }, 'Could not persist collaboration snapshot.'),
);

app.get('/health', async (_request, reply) => {
  try {
    await mongoClient.db('admin').command({ ping: 1 });
    return { status: 'ok', database: 'ok' };
  } catch {
    return reply.code(503).send({ status: 'unavailable', database: 'unavailable' });
  }
});

app.addHook('onClose', async () => {
  await collaborationServer.stop();
  await mongoClient.close();
});

try {
  await mongoClient.connect();
  await app.ready();
  await collaborationServer.start();
  await app.listen({ host: '0.0.0.0', port });
} catch (error) {
  app.log.error(error);
  await collaborationServer.stop();
  await mongoClient.close();
  process.exitCode = 1;
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app.close().catch((error: unknown) => app.log.error(error));
  });
}
