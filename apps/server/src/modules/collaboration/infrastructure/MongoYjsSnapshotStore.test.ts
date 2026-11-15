import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { Binary, MongoClient } from 'mongodb';
import * as Y from 'yjs';
import MongoYjsSnapshotStore from './MongoYjsSnapshotStore.js';

test('stores Yjs snapshots as BSON Binary and restores them into a fresh document', async () => {
  const mongoUrl = process.env.MONGODB_URI;
  assert.ok(mongoUrl, 'MONGODB_URI must point to the MongoDB test service');

  const client = new MongoClient(mongoUrl);
  await client.connect();
  const collection = client.db('bpmn_collab_test').collection<{
    _id: string;
    snapshot: Binary;
    updatedAt: Date;
  }>('yjs_snapshots');
  const store = new MongoYjsSnapshotStore(collection);
  const documentName = `snapshot-test-${randomUUID()}`;
  const original = new Y.Doc();
  const recovered = new Y.Doc();

  try {
    original.getMap('bpmn-elements').set('Task_Test', {
      id: 'Task_Test',
      kind: 'shape',
      name: 'Persisted task',
    });
    await store.save(documentName, Y.encodeStateAsUpdate(original));

    const stored = await collection.findOne({ _id: documentName });
    assert.ok(stored?.snapshot instanceof Binary, 'snapshot must be stored using BSON Binary');

    const snapshot = await store.load(documentName);
    assert.ok(snapshot);
    Y.applyUpdate(recovered, snapshot);
    assert.deepEqual(recovered.getMap('bpmn-elements').get('Task_Test'), {
      id: 'Task_Test',
      kind: 'shape',
      name: 'Persisted task',
    });
    assert.equal(await store.load(`missing-${documentName}`), undefined);
  } finally {
    original.destroy();
    recovered.destroy();
    await collection.deleteOne({ _id: documentName });
    await client.close();
  }
});
