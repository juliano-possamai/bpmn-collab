import * as Y from 'yjs';
import type { BpmnDiagramSynchronizer, BpmnElementState } from './BpmnDiagramSynchronizer';
import type { CollaborationProvider, CollaborationProviderFactory } from './CollaborationProviderFactory';

const LOCAL_ORIGIN = Symbol('local-bpmn-edit');

export default class BpmnCollaboration {
  private readonly document = new Y.Doc();
  private readonly elements = this.document.getMap<BpmnElementState>('bpmn-elements');
  private readonly provider: CollaborationProvider;
  private initialized = false;
  private synchronized = false;
  private publishingLocalChanges = false;
  private applyingSharedState = false;
  private synchronizingLocalState = false;

  constructor(
    private readonly diagram: BpmnDiagramSynchronizer,
    accessToken: string,
    private readonly onStatus: (message: string) => void,
    createProvider: CollaborationProviderFactory,
    documentName = getDocumentName(),
  ) {
    this.provider = createProvider({
      document: this.document,
      documentName,
      accessToken,
      onStatus: (status) => {
        if (status === 'connected') {
          this.onStatus(this.synchronized ? 'Connected and synchronized.' : 'Connected; synchronizing document…');
        } else {
          this.onStatus('Collaboration disconnected.');
        }
      },
      onSynced: () => {
        try {
          this.handleInitialSync();
          this.synchronized = true;
          this.onStatus('Connected and synchronized.');
        } catch (error) {
          console.error('collaboration-initialization-failed', error);
          this.onStatus('Could not initialize collaboration.');
        }
      },
      onAuthenticationFailed: () => {
        this.onStatus('Authentication failed or this account cannot access the document.');
      },
    });
  }

  syncLocalState(): void {
    if (!this.initialized || this.applyingSharedState || this.synchronizingLocalState) return;

    this.synchronizingLocalState = true;
    try {
      this.diagram.moveExternalLabelsWithShapes(this.elements.values());
      const states = this.diagram.captureState();
      const currentIds = new Set(states.map(({ id }) => id));

      this.publishingLocalChanges = true;
      try {
        this.document.transact(() => {
          for (const state of states) {
            if (JSON.stringify(this.elements.get(state.id)) !== JSON.stringify(state)) {
              this.elements.set(state.id, state);
            }
          }

          for (const id of this.elements.keys()) {
            if (!currentIds.has(id)) this.elements.delete(id);
          }
        }, LOCAL_ORIGIN);
      } finally {
        this.publishingLocalChanges = false;
      }
    } finally {
      this.synchronizingLocalState = false;
    }
  }

  destroy(): void {
    this.elements.unobserve(this.onSharedStateChanged);
    this.diagram.offChange(this.onCommandStackChanged);
    this.provider.destroy();
    this.document.destroy();
  }

  private handleInitialSync(): void {
    if (this.initialized) return;
    this.initialized = true;
    this.elements.observe(this.onSharedStateChanged);
    this.diagram.onChange(this.onCommandStackChanged);

    if (this.elements.size === 0) {
      this.syncLocalState();
    } else {
      this.applySharedState();
    }
  }

  private readonly onCommandStackChanged = (): void => {
    if (!this.applyingSharedState && !this.synchronizingLocalState) this.syncLocalState();
  };

  private readonly onSharedStateChanged = (): void => {
    if (this.publishingLocalChanges || this.applyingSharedState) return;
    this.applySharedState();
  };

  private applySharedState(): void {
    this.applyingSharedState = true;
    try {
      this.diagram.applyState(this.elements.values());
    } finally {
      this.applyingSharedState = false;
    }
  }
}

function getDocumentName(): string {
  const requestedName = new URLSearchParams(window.location.search).get('document');
  return requestedName && /^[a-zA-Z0-9_-]{1,80}$/.test(requestedName)
    ? requestedName
    : 'request-review';
}
