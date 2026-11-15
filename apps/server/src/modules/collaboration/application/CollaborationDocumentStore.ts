export interface CollaborationDocumentStore {
  load(documentName: string): Promise<Uint8Array | undefined>;
  save(documentName: string, snapshot: Uint8Array): Promise<void>;
}
