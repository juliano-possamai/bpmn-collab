import * as Y from 'yjs';

export type CollaborationProviderStatus = 'connected' | 'disconnected';

export type CollaborationProviderOptions = {
  document: Y.Doc;
  documentName: string;
  accessToken: string;
  onStatus: (status: CollaborationProviderStatus) => void;
  onSynced: () => void;
  onAuthenticationFailed: () => void;
};

export type CollaborationProvider = { destroy: () => void };

export type CollaborationProviderFactory = (
  options: CollaborationProviderOptions,
) => CollaborationProvider;
