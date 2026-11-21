import assert from 'node:assert/strict';
import test from 'node:test';
import * as Y from 'yjs';
import type { BpmnShapeState } from './BpmnDiagramSynchronizer';
import {
  createSharedBpmnElement,
  migrateLegacyBpmnElements,
  readSharedBpmnElement,
  updateSharedBpmnElement,
} from './BpmnSharedState';

const initialShape: BpmnShapeState = {
  kind: 'shape',
  id: 'Task_Review',
  bpmnType: 'bpmn:Task',
  name: 'Review request',
  x: 280,
  y: 158,
  width: 110,
  height: 80,
};

test('merges a name edit and a bounds edit made concurrently on one BPMN element', () => {
  const aliceDocument = new Y.Doc();
  const aliceElements = aliceDocument.getMap<unknown>('bpmn-elements');
  aliceElements.set(initialShape.id, createSharedBpmnElement(initialShape));

  const bobDocument = new Y.Doc();
  Y.applyUpdate(bobDocument, Y.encodeStateAsUpdate(aliceDocument));
  const bobElements = bobDocument.getMap<unknown>('bpmn-elements');

  const aliceRecord = aliceElements.get(initialShape.id) as Y.Map<unknown>;
  const bobRecord = bobElements.get(initialShape.id) as Y.Map<unknown>;
  updateSharedBpmnElement(aliceRecord, initialShape, { ...initialShape, name: 'Review approved' });
  updateSharedBpmnElement(bobRecord, initialShape, { ...initialShape, x: 340, y: 210 });

  const aliceUpdate = Y.encodeStateAsUpdate(aliceDocument);
  const bobUpdate = Y.encodeStateAsUpdate(bobDocument);
  Y.applyUpdate(aliceDocument, bobUpdate);
  Y.applyUpdate(bobDocument, aliceUpdate);

  const aliceState = readSharedBpmnElement(aliceElements.get(initialShape.id));
  const bobState = readSharedBpmnElement(bobElements.get(initialShape.id));
  assert.deepEqual(aliceState, bobState);
  assert.deepEqual(aliceState, { ...initialShape, name: 'Review approved', x: 340, y: 210 });
});

test('resolves concurrent writes to the same field deterministically across replicas', () => {
  const aliceDocument = new Y.Doc();
  const aliceElements = aliceDocument.getMap<unknown>('bpmn-elements');
  aliceElements.set(initialShape.id, createSharedBpmnElement(initialShape));

  const bobDocument = new Y.Doc();
  Y.applyUpdate(bobDocument, Y.encodeStateAsUpdate(aliceDocument));
  const bobElements = bobDocument.getMap<unknown>('bpmn-elements');
  const aliceRecord = aliceElements.get(initialShape.id) as Y.Map<unknown>;
  const bobRecord = bobElements.get(initialShape.id) as Y.Map<unknown>;

  updateSharedBpmnElement(aliceRecord, initialShape, { ...initialShape, name: 'Alice name' });
  updateSharedBpmnElement(bobRecord, initialShape, { ...initialShape, name: 'Bob name' });

  const aliceUpdate = Y.encodeStateAsUpdate(aliceDocument);
  const bobUpdate = Y.encodeStateAsUpdate(bobDocument);
  Y.applyUpdate(aliceDocument, bobUpdate);
  Y.applyUpdate(bobDocument, aliceUpdate);

  const aliceState = readSharedBpmnElement(aliceElements.get(initialShape.id));
  const bobState = readSharedBpmnElement(bobElements.get(initialShape.id));
  assert.deepEqual(aliceState, bobState);
  assert.ok(aliceState?.kind === 'shape' && ['Alice name', 'Bob name'].includes(aliceState.name ?? ''));
});

test('migrates plain element values from persisted pre field-level snapshots', () => {
  const document = new Y.Doc();
  const elements = document.getMap<unknown>('bpmn-elements');
  elements.set(initialShape.id, initialShape);

  migrateLegacyBpmnElements(elements);

  const sharedRecord = elements.get(initialShape.id);
  assert.ok(sharedRecord instanceof Y.Map);
  assert.deepEqual(readSharedBpmnElement(sharedRecord), initialShape);
  assert.deepEqual((sharedRecord as Y.Map<unknown>).get('bounds'), {
    x: initialShape.x,
    y: initialShape.y,
    width: initialShape.width,
    height: initialShape.height,
  });
  assert.equal((sharedRecord as Y.Map<unknown>).has('x'), false);
  assert.equal((sharedRecord as Y.Map<unknown>).has('y'), false);
});
