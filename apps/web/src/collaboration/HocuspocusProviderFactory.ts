import { HocuspocusProvider } from '@hocuspocus/provider';
import type { CollaborationProviderFactory } from './CollaborationProviderFactory';

const createHocuspocusProvider: CollaborationProviderFactory = ({
  document,
  documentName,
  accessToken,
  onStatus,
  onSynced,
  onAuthenticationFailed,
}) => {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';

  return new HocuspocusProvider({
    url: `${protocol}//${window.location.host}/collaboration`,
    name: documentName,
    document,
    token: accessToken,
    onAuthenticationFailed,
    onStatus: ({ status }) => {
      if (status === 'connected' || status === 'disconnected') onStatus(status);
    },
    onSynced: ({ state }) => {
      if (state) onSynced();
    },
  });
};

export default createHocuspocusProvider;
