import { HocuspocusProvider } from '@hocuspocus/provider';
import * as Y from 'yjs';

type BpmnElement = {
  id: string;
  type?: string;
  businessObject?: { name?: string };
};

type BpmnModelerBridge = {
  on: (event: string, listener: () => void) => void;
  off: (event: string, listener: () => void) => void;
  get: (service: string) => unknown;
};

type ElementRegistry = {
  getAll: () => BpmnElement[];
  get: (id: string) => BpmnElement | undefined;
};

type Modeling = {
  updateProperties: (element: BpmnElement, properties: { name: string }) => void;
};

const LOCAL_ORIGIN = Symbol('local-bpmn-edit');

export default class BpmnCollaboration {
  private readonly document = new Y.Doc();
  private readonly elementNames = this.document.getMap<string>('bpmn-element-names');
  private readonly provider: HocuspocusProvider;
  private readonly modeler: BpmnModelerBridge;
  private initialized = false;
  private publishingLocalChanges = false;

  constructor(
    modeler: object,
    onStatus: (message: string) => void,
    documentName = getDocumentName(),
  ) {
    this.modeler = modeler as BpmnModelerBridge;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';

    this.provider = new HocuspocusProvider({
      url: `${protocol}//${window.location.host}/collaboration`,
      name: documentName,
      document: this.document,
      onStatus: ({ status }) => {
        if (status === 'connected') {
          onStatus('Connected; synchronizing document…');
        } else if (status === 'disconnected') {
          onStatus('Collaboration disconnected.');
        }
      },
      onSynced: ({ state }) => {
        if (state) {
          this.handleInitialSync();
          onStatus('Connected and synchronized.');
        }
      },
    });
  }

  syncLocalNames(): void {
    if (!this.initialized) return;

    const registry = this.modeler.get('elementRegistry') as ElementRegistry;
    const namedElements = registry.getAll().filter((element) =>
      element.type !== 'label' && typeof element.businessObject?.name === 'string',
    );

    this.publishingLocalChanges = true;
    this.document.transact(() => {
      for (const element of namedElements) {
        const name = element.businessObject?.name;
        if (name !== undefined && this.elementNames.get(element.id) !== name) {
          this.elementNames.set(element.id, name);
        }
      }
    }, LOCAL_ORIGIN);
    this.publishingLocalChanges = false;
  }

  destroy(): void {
    this.elementNames.unobserve(this.onSharedNamesChanged);
    this.modeler.off('commandStack.changed', this.onCommandStackChanged);
    this.provider.destroy();
    this.document.destroy();
  }

  private handleInitialSync(): void {
    if (this.initialized) return;
    this.initialized = true;
    this.elementNames.observe(this.onSharedNamesChanged);

    if (this.elementNames.size === 0) {
      this.syncLocalNames();
    } else {
      this.applySharedNames();
    }

    this.modeler.on('commandStack.changed', this.onCommandStackChanged);
  }

  private readonly onCommandStackChanged = (): void => {
    if (!this.publishingLocalChanges) this.syncLocalNames();
  };

  private readonly onSharedNamesChanged = (event: Y.YMapEvent<string>): void => {
    if (this.publishingLocalChanges) return;

    for (const id of event.keysChanged) {
      const name = this.elementNames.get(id);
      if (name !== undefined) this.applySharedName(id, name);
    }
  };

  private applySharedNames(): void {
    for (const [id, name] of this.elementNames) {
      this.applySharedName(id, name);
    }
  }

  private applySharedName(id: string, name: string): void {
    const registry = this.modeler.get('elementRegistry') as ElementRegistry;
    const element = registry.get(id);
    if (!element || element.type === 'label' || element.businessObject?.name === name) return;

    const modeling = this.modeler.get('modeling') as Modeling;
    modeling.updateProperties(element, { name });
  }
}

function getDocumentName(): string {
  const requestedName = new URLSearchParams(window.location.search).get('document');
  return requestedName && /^[a-zA-Z0-9_-]{1,80}$/.test(requestedName)
    ? requestedName
    : 'request-review';
}
