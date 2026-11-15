import Fastify from 'fastify';
import { MongoClient } from 'mongodb';

const port = Number(process.env.PORT ?? 3000);
const mongoUrl = process.env.MONGODB_URI ?? 'mongodb://localhost:27017';
const mongoClient = new MongoClient(mongoUrl, { serverSelectionTimeoutMS: 1500 });
const app = Fastify({ logger: true });

app.get('/health', async (_request, reply) => {
  try {
    await mongoClient.db('admin').command({ ping: 1 });
    return { status: 'ok', database: 'ok' };
  } catch {
    return reply.code(503).send({ status: 'unavailable', database: 'unavailable' });
  }
});

app.addHook('onClose', async () => {
  await mongoClient.close();
});

try {
  await mongoClient.connect();
  await app.listen({ host: '0.0.0.0', port });
} catch (error) {
  app.log.error(error);
  await mongoClient.close();
  process.exitCode = 1;
}
