import { HocuspocusProvider } from '@hocuspocus/provider';
import * as Y from 'yjs';

type BpmnPoint = { x: number; y: number };
type BpmnLabelState = Pick<BpmnShapeState, 'x' | 'y' | 'width' | 'height'>;

type BpmnShapeState = {
  kind: 'shape';
  id: string;
  bpmnType: string;
  name?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  label?: BpmnLabelState;
};

type BpmnConnectionState = {
  kind: 'connection';
  id: string;
  bpmnType: string;
  name?: string;
  sourceId: string;
  targetId: string;
  waypoints: BpmnPoint[];
  label?: BpmnLabelState;
};

type BpmnElementState = BpmnShapeState | BpmnConnectionState;

type BpmnBusinessObject = {
  $type: string;
  id?: string;
  name?: string;
  sourceRef?: BpmnBusinessObject;
  targetRef?: BpmnBusinessObject;
};

type BpmnElement = {
  id: string;
  type?: string;
  isRoot?: boolean;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  waypoints?: BpmnPoint[];
  source?: BpmnElement;
  target?: BpmnElement;
  parent?: BpmnElement | null;
  children?: BpmnElement[] | null;
  label?: BpmnElement;
  labelTarget?: BpmnElement;
  businessObject?: BpmnBusinessObject;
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
  createShape: (shape: Partial<BpmnElement>, position: BpmnPoint, parent: BpmnElement) => BpmnElement;
  createConnection: (
    source: BpmnElement,
    target: BpmnElement,
    connection: Partial<BpmnElement> & { waypoints?: BpmnPoint[] },
    parent: BpmnElement,
  ) => BpmnElement;
  moveShape: (shape: BpmnElement, delta: BpmnPoint) => void;
  removeShape: (shape: BpmnElement) => void;
  removeConnection: (connection: BpmnElement) => void;
  updateProperties: (element: BpmnElement, properties: { name: string }) => void;
  updateWaypoints: (connection: BpmnElement, waypoints: BpmnPoint[]) => void;
};

type Moddle = {
  create: (type: string, properties: Record<string, unknown>) => BpmnBusinessObject;
};

type Canvas = { getRootElement: () => BpmnElement };

const LOCAL_ORIGIN = Symbol('local-bpmn-edit');

export default class BpmnCollaboration {
  private readonly document = new Y.Doc();
  private readonly elements = this.document.getMap<BpmnElementState>('bpmn-elements');
  private readonly provider: HocuspocusProvider;
  private readonly modeler: BpmnModelerBridge;
  private initialized = false;
  private synchronized = false;
  private publishingLocalChanges = false;
  private applyingSharedState = false;
  private synchronizingLocalState = false;

  constructor(
    modeler: object,
    onStatus: (message: string) => void,
    accessToken: string,
    documentName = getDocumentName(),
  ) {
    this.modeler = modeler as BpmnModelerBridge;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';

    this.provider = new HocuspocusProvider({
      url: `${protocol}//${window.location.host}/collaboration`,
      name: documentName,
      document: this.document,
      token: accessToken,
      onAuthenticationFailed: () => {
        onStatus('Authentication failed or this account cannot access the document.');
      },
      onStatus: ({ status }) => {
        if (status === 'connected') {
          onStatus(this.synchronized ? 'Connected and synchronized.' : 'Connected; synchronizing document…');
        } else if (status === 'disconnected') {
          onStatus('Collaboration disconnected.');
        }
      },
      onSynced: ({ state }) => {
        if (!state) return;
        try {
          this.handleInitialSync();
          this.synchronized = true;
          onStatus('Connected and synchronized.');
        } catch (error) {
          console.error('collaboration-initialization-failed', error);
          onStatus('Could not initialize collaboration.');
        }
      },
    });
  }

  syncLocalState(): void {
    if (!this.initialized || this.applyingSharedState || this.synchronizingLocalState) return;

    this.synchronizingLocalState = true;
    try {
      this.moveExternalLabelsWithShapes();
      const states = this.captureLocalState();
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
    this.modeler.off('commandStack.changed', this.onCommandStackChanged);
    this.provider.destroy();
    this.document.destroy();
  }

  private handleInitialSync(): void {
    if (this.initialized) return;
    this.initialized = true;
    this.elements.observe(this.onSharedStateChanged);
    this.modeler.on('commandStack.changed', this.onCommandStackChanged);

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

  private captureLocalState(): BpmnElementState[] {
    const registry = this.modeler.get('elementRegistry') as ElementRegistry;
    const canvas = this.modeler.get('canvas') as Canvas;
    const root = canvas.getRootElement();
    const states: BpmnElementState[] = [];

    for (const element of registry.getAll()) {
      const businessObject = element.businessObject;
      if (!businessObject || element === root || isDiagramRoot(element) || element.type === 'label') continue;

      if (element.source && element.target && element.waypoints) {
        states.push({
          kind: 'connection',
          id: element.id,
          bpmnType: businessObject.$type,
          ...(businessObject.name === undefined ? {} : { name: businessObject.name }),
          sourceId: element.source.id,
          targetId: element.target.id,
          waypoints: element.waypoints.map(({ x, y }) => ({ x, y })),
          ...captureLabelState(element, registry),
        });
      } else if (
        Number.isFinite(element.x) && Number.isFinite(element.y) &&
        Number.isFinite(element.width) && Number.isFinite(element.height)
      ) {
        states.push({
          kind: 'shape',
          id: element.id,
          bpmnType: businessObject.$type,
          ...(businessObject.name === undefined ? {} : { name: businessObject.name }),
          x: element.x!,
          y: element.y!,
          width: element.width!,
          height: element.height!,
          ...captureLabelState(element, registry),
        });
      }
    }

    return states;
  }

  private applySharedState(): void {
    const states = [...this.elements.values()];
    const shapes = states.filter((state): state is BpmnShapeState => state.kind === 'shape');
    const shapeIds = new Set(shapes.map(({ id }) => id));
    const connections = states.filter((state): state is BpmnConnectionState =>
      state.kind === 'connection' && shapeIds.has(state.sourceId) && shapeIds.has(state.targetId),
    );
    const desiredById = new Map(states.map((state) => [state.id, state]));
    const validConnectionById = new Map(connections.map((state) => [state.id, state]));
    const registry = this.modeler.get('elementRegistry') as ElementRegistry;
    const modeling = this.modeler.get('modeling') as Modeling;
    const moddle = this.modeler.get('moddle') as Moddle;
    const canvas = this.modeler.get('canvas') as Canvas;
    const root = canvas.getRootElement();

    this.applyingSharedState = true;
    try {
      const existingElements = registry.getAll().filter((element) =>
        element !== root && element.businessObject && !isDiagramRoot(element) && element.type !== 'label',
      );

      for (const element of existingElements) {
        if (registry.get(element.id) !== element) continue;

        const desired = desiredById.get(element.id);
        if (element.source && element.target) {
          const desiredConnection = validConnectionById.get(element.id);
          const endpointsChanged = desiredConnection && (
            desiredConnection.sourceId !== element.source.id || desiredConnection.targetId !== element.target.id ||
            desiredConnection.bpmnType !== element.businessObject?.$type
          );
          if ((!desiredConnection || endpointsChanged) && registry.get(element.id) === element) {
            modeling.removeConnection(element);
          }
          continue;
        }

        if (!desired || desired.kind !== 'shape' || desired.bpmnType !== element.businessObject?.$type) {
          if (
            element !== root && registry.get(element.id) === element &&
            element.parent && Array.isArray(element.parent.children)
          ) {
            modeling.removeShape(element);
          }
        }
      }

      for (const state of shapes) {
        const current = registry.get(state.id);
        if (!current) {
          const businessObject = moddle.create(state.bpmnType, {
            id: state.id,
            ...(state.name === undefined ? {} : { name: state.name }),
          });
          modeling.createShape({
            id: state.id,
            type: state.bpmnType,
            businessObject,
            x: state.x,
            y: state.y,
            width: state.width,
            height: state.height,
          }, { x: state.x + state.width / 2, y: state.y + state.height / 2 }, root);
          const created = registry.get(state.id);
          if (created) applyLabelPosition(created, state.label, registry, modeling);
          continue;
        }

        const currentName = current.businessObject?.name ?? '';
        const desiredName = state.name ?? '';
        if (currentName !== desiredName) modeling.updateProperties(current, { name: desiredName });

        if (current.x !== state.x || current.y !== state.y) {
          modeling.moveShape(current, { x: state.x - (current.x ?? state.x), y: state.y - (current.y ?? state.y) });
        }
        applyLabelPosition(current, state.label, registry, modeling);
      }

      for (const state of connections) {
        const source = registry.get(state.sourceId);
        const target = registry.get(state.targetId);
        if (!source || !target) continue;

        const current = registry.get(state.id);
        if (!current) {
          const businessObject = moddle.create(state.bpmnType, {
            id: state.id,
            sourceRef: source.businessObject,
            targetRef: target.businessObject,
            ...(state.name === undefined ? {} : { name: state.name }),
          });
          modeling.createConnection(source, target, {
            id: state.id,
            type: state.bpmnType,
            businessObject,
            waypoints: state.waypoints,
          }, root);
        } else if (JSON.stringify(current.waypoints) !== JSON.stringify(state.waypoints)) {
          modeling.updateWaypoints(current, state.waypoints);
        }

        const updated = registry.get(state.id);
        if (updated) applyLabelPosition(updated, state.label, registry, modeling);
      }
    } finally {
      this.applyingSharedState = false;
    }
  }

  private moveExternalLabelsWithShapes(): void {
    const previousById = new Map(
      [...this.elements.values()]
        .filter((state): state is BpmnShapeState => state.kind === 'shape')
        .map((state) => [state.id, state]),
    );
    const registry = this.modeler.get('elementRegistry') as ElementRegistry;
    const modeling = this.modeler.get('modeling') as Modeling;

    for (const state of this.captureLocalState()) {
      if (state.kind !== 'shape' || !state.label) continue;

      const previous = previousById.get(state.id);
      if (!previous?.label) continue;

      const delta = { x: state.x - previous.x, y: state.y - previous.y };
      const labelWasNotMoved = state.label.x === previous.label.x && state.label.y === previous.label.y;
      if ((delta.x === 0 && delta.y === 0) || !labelWasNotMoved) continue;

      const element = registry.get(state.id);
      const label = element && getExternalLabel(element, registry);
      if (label) modeling.moveShape(label, delta);
    }
  }
}

function getDocumentName(): string {
  const requestedName = new URLSearchParams(window.location.search).get('document');
  return requestedName && /^[a-zA-Z0-9_-]{1,80}$/.test(requestedName)
    ? requestedName
    : 'request-review';
}

function isDiagramRoot(element: BpmnElement): boolean {
  return element.isRoot === true ||
    element.businessObject?.$type === 'bpmn:Process' ||
    element.businessObject?.$type === 'bpmn:Collaboration';
}

function captureLabelState(element: BpmnElement, registry: ElementRegistry): { label?: BpmnLabelState } {
  const label = getExternalLabel(element, registry);
  if (
    !label || !Number.isFinite(label.x) || !Number.isFinite(label.y) ||
    !Number.isFinite(label.width) || !Number.isFinite(label.height)
  ) {
    return {};
  }

  return {
    label: { x: label.x!, y: label.y!, width: label.width!, height: label.height! },
  };
}

function applyLabelPosition(
  element: BpmnElement,
  desired: BpmnLabelState | undefined,
  registry: ElementRegistry,
  modeling: Modeling,
): void {
  if (!desired) return;

  const label = getExternalLabel(element, registry);
  if (!label || (label.x === desired.x && label.y === desired.y)) return;

  modeling.moveShape(label, {
    x: desired.x - (label.x ?? desired.x),
    y: desired.y - (label.y ?? desired.y),
  });
}

function getExternalLabel(element: BpmnElement, registry: ElementRegistry): BpmnElement | undefined {
  const label = element.label ?? registry.get(`${element.id}_label`);
  return label?.type === 'label' && label.labelTarget === element ? label : undefined;
}
