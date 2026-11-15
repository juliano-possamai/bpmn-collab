export type BpmnGraphShape = { kind: 'shape'; id: string };

export type BpmnGraphConnection = {
  kind: 'connection';
  id: string;
  sourceId: string;
  targetId: string;
};

export type BpmnGraphElement = BpmnGraphShape | BpmnGraphConnection;

export function findOrphanConnectionIds(elements: Iterable<BpmnGraphElement>): string[] {
  const states = [...elements];
  const shapeIds = new Set(states.filter(isShape).map(({ id }) => id));

  return states
    .filter(isConnection)
    .filter(({ sourceId, targetId }) => !shapeIds.has(sourceId) || !shapeIds.has(targetId))
    .map(({ id }) => id);
}

function isShape(element: BpmnGraphElement): element is BpmnGraphShape {
  return element.kind === 'shape';
}

function isConnection(element: BpmnGraphElement): element is BpmnGraphConnection {
  return element.kind === 'connection';
}
