import * as Y from 'yjs';
import type { BpmnDiagramSynchronizer, BpmnElementState } from './BpmnDiagramSynchronizer';
import type { CollaborationProvider, CollaborationProviderFactory } from './CollaborationProviderFactory';
import {
  createSharedBpmnElement,
  migrateLegacyBpmnElements,
  readSharedBpmnElement,
  updateSharedBpmnElement,
} from './BpmnSharedState';

const LOCAL_ORIGIN = Symbol('local-bpmn-edit');

export default class BpmnCollaboration {
  private readonly document = new Y.Doc();
  private readonly elements = this.document.getMap<unknown>('bpmn-elements');
  private readonly provider: CollaborationProvider;
  private lastLocalStates = new Map<string, BpmnElementState>();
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
      this.diagram.moveExternalLabelsWithShapes(this.lastLocalStates.values());
      const states = this.diagram.captureState();
      const statesById = new Map(states.map((state) => [state.id, state]));

      this.publishingLocalChanges = true;
      try {
        this.document.transact(() => {
          for (const state of states) {
            const previous = this.lastLocalStates.get(state.id);
            const shared = this.elements.get(state.id);

            if (!previous || !(shared instanceof Y.Map)) {
              this.elements.set(state.id, createSharedBpmnElement(state));
            } else {
              updateSharedBpmnElement(shared, previous, state);
            }
          }

          for (const id of this.elements.keys()) {
            if (!statesById.has(id)) this.elements.delete(id);
          }
        }, LOCAL_ORIGIN);
        this.lastLocalStates = statesById;
      } finally {
        this.publishingLocalChanges = false;
      }
    } finally {
      this.synchronizingLocalState = false;
    }
  }

  destroy(): void {
    this.elements.unobserveDeep(this.onSharedStateChanged);
    this.diagram.offChange(this.onCommandStackChanged);
    this.provider.destroy();
    this.document.destroy();
  }

  private handleInitialSync(): void {
    if (this.initialized) return;
    this.initialized = true;
    this.elements.observeDeep(this.onSharedStateChanged);
    this.diagram.onChange(this.onCommandStackChanged);

    this.publishingLocalChanges = true;
    try {
      this.document.transact(() => migrateLegacyBpmnElements(this.elements));
    } finally {
      this.publishingLocalChanges = false;
    }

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
      const states = [...this.elements.values()]
        .map(readSharedBpmnElement)
        .filter((state): state is BpmnElementState => state !== undefined);
      this.diagram.applyState(states);
      this.lastLocalStates = new Map(this.diagram.captureState().map((state) => [state.id, state]));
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
