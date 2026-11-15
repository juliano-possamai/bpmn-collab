export type BpmnPoint = { x: number; y: number };

export type BpmnShapeState = {
  kind: 'shape';
  id: string;
  bpmnType: string;
  name?: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type BpmnConnectionState = {
  kind: 'connection';
  id: string;
  bpmnType: string;
  name?: string;
  sourceId: string;
  targetId: string;
  waypoints: BpmnPoint[];
};

export type BpmnElementState = BpmnShapeState | BpmnConnectionState;

export function findOrphanConnectionIds(elements: Iterable<BpmnElementState>): string[] {
  const states = [...elements];
  const shapeIds = new Set(states.filter(isShape).map(({ id }) => id));

  return states
    .filter(isConnection)
    .filter(({ sourceId, targetId }) => !shapeIds.has(sourceId) || !shapeIds.has(targetId))
    .map(({ id }) => id);
}

function isShape(element: BpmnElementState): element is BpmnShapeState {
  return element.kind === 'shape';
}

function isConnection(element: BpmnElementState): element is BpmnConnectionState {
  return element.kind === 'connection';
}
