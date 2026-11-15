export type BpmnPoint = { x: number; y: number };
export type BpmnLabelState = { x: number; y: number; width: number; height: number };

export type BpmnShapeState = {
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

export type BpmnConnectionState = {
  kind: 'connection';
  id: string;
  bpmnType: string;
  name?: string;
  sourceId: string;
  targetId: string;
  waypoints: BpmnPoint[];
  label?: BpmnLabelState;
};

export type BpmnElementState = BpmnShapeState | BpmnConnectionState;

export interface BpmnDiagramSynchronizer {
  onChange(listener: () => void): void;
  offChange(listener: () => void): void;
  captureState(): BpmnElementState[];
  moveExternalLabelsWithShapes(previousState: Iterable<BpmnElementState>): void;
  applyState(states: Iterable<BpmnElementState>): void;
}
