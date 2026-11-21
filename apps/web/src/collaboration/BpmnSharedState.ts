import * as Y from 'yjs';
import type {
  BpmnConnectionState,
  BpmnElementState,
  BpmnLabelState,
  BpmnPoint,
  BpmnShapeState,
} from './BpmnDiagramSynchronizer';

export type SharedBpmnElements = Y.Map<unknown>;
export type SharedBpmnElement = Y.Map<unknown>;

type Bounds = Pick<BpmnShapeState, 'x' | 'y' | 'width' | 'height'>;
type Endpoints = Pick<BpmnConnectionState, 'sourceId' | 'targetId'>;
type SharedFields = Record<string, unknown>;

export function createSharedBpmnElement(state: BpmnElementState): SharedBpmnElement {
  const record = new Y.Map<unknown>();
  for (const [key, value] of Object.entries(toSharedFields(state))) record.set(key, value);
  return record;
}

export function updateSharedBpmnElement(
  record: SharedBpmnElement,
  previous: BpmnElementState,
  current: BpmnElementState,
): void {
  const previousFields = toSharedFields(previous);
  const currentFields = toSharedFields(current);
  const keys = new Set([...Object.keys(previousFields), ...Object.keys(currentFields)]);

  for (const key of keys) {
    const hadValue = Object.hasOwn(previousFields, key);
    const hasValue = Object.hasOwn(currentFields, key);
    if (hadValue === hasValue && areEqual(previousFields[key], currentFields[key])) continue;

    if (hasValue) record.set(key, currentFields[key]);
    else record.delete(key);
  }
}

export function readSharedBpmnElement(value: unknown): BpmnElementState | undefined {
  if (value instanceof Y.Map) return fromSharedFields(value.toJSON() as SharedFields);

  // Previous snapshots stored each complete element as a plain JSON value.
  if (isLegacyElementState(value)) return value;
  return undefined;
}

export function migrateLegacyBpmnElements(elements: SharedBpmnElements): void {
  for (const [id, value] of [...elements.entries()]) {
    if (value instanceof Y.Map) continue;
    const state = readSharedBpmnElement(value);
    if (!state) continue;
    elements.set(id, createSharedBpmnElement(state));
  }
}

function toSharedFields(state: BpmnElementState): SharedFields {
  const shared: SharedFields = {
    id: state.id,
    kind: state.kind,
    bpmnType: state.bpmnType,
    ...(state.name === undefined ? {} : { name: state.name }),
    ...(state.label === undefined ? {} : { label: state.label }),
  };

  if (state.kind === 'shape') {
    shared.bounds = boundsFromShape(state);
  } else {
    shared.endpoints = { sourceId: state.sourceId, targetId: state.targetId } satisfies Endpoints;
    shared.waypoints = state.waypoints.map(({ x, y }) => ({ x, y })) satisfies BpmnPoint[];
  }

  return shared;
}

function fromSharedFields(fields: SharedFields): BpmnElementState | undefined {
  if (typeof fields.id !== 'string' || typeof fields.bpmnType !== 'string') return undefined;

  const common = {
    id: fields.id,
    bpmnType: fields.bpmnType,
    ...(typeof fields.name === 'string' ? { name: fields.name } : {}),
    ...(isLabel(fields.label) ? { label: fields.label } : {}),
  };

  if (fields.kind === 'shape' && isBounds(fields.bounds)) {
    return { ...common, kind: 'shape', ...fields.bounds };
  }

  if (fields.kind === 'connection' && isEndpoints(fields.endpoints) && isWaypoints(fields.waypoints)) {
    return {
      ...common,
      kind: 'connection',
      ...fields.endpoints,
      waypoints: fields.waypoints,
    };
  }

  return undefined;
}

function boundsFromShape(state: BpmnShapeState): Bounds {
  return { x: state.x, y: state.y, width: state.width, height: state.height };
}

function isLegacyElementState(value: unknown): value is BpmnElementState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<BpmnElementState>;
  if (typeof candidate.id !== 'string' || typeof candidate.bpmnType !== 'string') return false;

  if (candidate.kind === 'shape') {
    const shape = candidate as Partial<BpmnShapeState>;
    return [shape.x, shape.y, shape.width, shape.height].every((number) => typeof number === 'number');
  }

  if (candidate.kind === 'connection') {
    const connection = candidate as Partial<BpmnConnectionState>;
    return typeof connection.sourceId === 'string' && typeof connection.targetId === 'string' &&
      isWaypoints(connection.waypoints);
  }

  return false;
}

function isBounds(value: unknown): value is Bounds {
  if (!value || typeof value !== 'object') return false;
  const bounds = value as Partial<Bounds>;
  return [bounds.x, bounds.y, bounds.width, bounds.height].every((number) => typeof number === 'number');
}

function isEndpoints(value: unknown): value is Endpoints {
  if (!value || typeof value !== 'object') return false;
  const endpoints = value as Partial<Endpoints>;
  return typeof endpoints.sourceId === 'string' && typeof endpoints.targetId === 'string';
}

function isWaypoints(value: unknown): value is BpmnPoint[] {
  return Array.isArray(value) && value.every((point) =>
    Boolean(point) && typeof point.x === 'number' && typeof point.y === 'number',
  );
}

function isLabel(value: unknown): value is BpmnLabelState {
  if (!value || typeof value !== 'object') return false;
  const label = value as Partial<BpmnLabelState>;
  return [label.x, label.y, label.width, label.height].every((number) => typeof number === 'number');
}

function areEqual(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}
