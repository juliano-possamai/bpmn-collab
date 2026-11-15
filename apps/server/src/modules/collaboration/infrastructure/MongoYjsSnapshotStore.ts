import { Binary, Collection } from 'mongodb';
import { CollaborationDocumentStore } from '../application/CollaborationDocumentStore.js';

type YjsSnapshotDocument = {
  _id: string;
  snapshot: Binary;
  updatedAt: Date;
};

export default class MongoYjsSnapshotStore implements CollaborationDocumentStore {
  constructor(private readonly snapshots: Collection<YjsSnapshotDocument>) {}

  async load(documentName: string): Promise<Uint8Array | undefined> {
    const stored = await this.snapshots.findOne({ _id: documentName });
    if (!stored) return undefined;
    if (!(stored.snapshot instanceof Binary)) {
      throw new Error(`Stored Yjs snapshot for document "${documentName}" is not BSON Binary.`);
    }

    return new Uint8Array(stored.snapshot.value());
  }

  async save(documentName: string, snapshot: Uint8Array): Promise<void> {
    await this.snapshots.updateOne(
      { _id: documentName },
      {
        $set: {
          snapshot: new Binary(snapshot),
          updatedAt: new Date(),
        },
      },
      { upsert: true },
    );
  }
}
