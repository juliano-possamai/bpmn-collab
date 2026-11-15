export type Identity = {
  id: string;
  username: string;
  accessibleDocuments: readonly string[];
  accessibleDocumentPrefixes?: readonly string[];
};

export type IdentitySummary = Pick<Identity, 'id' | 'username'>;

export function canAccessDocument(identity: Identity, documentName: string): boolean {
  return identity.accessibleDocuments.includes(documentName) ||
    identity.accessibleDocumentPrefixes?.some((prefix) => documentName.startsWith(prefix)) === true;
}
