import Fastify from 'fastify';
import { MongoClient } from 'mongodb';
import CollaborationWebSocketServer from './modules/collaboration/infrastructure/CollaborationWebSocketServer.js';

const port = Number(process.env.PORT ?? 3000);
const collaborationPort = Number(process.env.COLLABORATION_PORT ?? 1234);
const mongoUrl = process.env.MONGODB_URI ?? 'mongodb://localhost:27017';
const mongoClient = new MongoClient(mongoUrl, { serverSelectionTimeoutMS: 1500 });
const app = Fastify({ logger: true });
const collaborationServer = new CollaborationWebSocketServer(collaborationPort);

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
