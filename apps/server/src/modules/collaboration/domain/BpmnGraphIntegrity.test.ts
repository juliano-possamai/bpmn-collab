import assert from 'node:assert/strict';
import test from 'node:test';
import * as Y from 'yjs';
import { BpmnElementState, findOrphanConnectionIds } from './BpmnGraphIntegrity.js';

const start: BpmnElementState = {
  kind: 'shape', id: 'Start_A', bpmnType: 'bpmn:StartEvent',
  x: 100, y: 100, width: 36, height: 36,
};
const task: BpmnElementState = {
  kind: 'shape', id: 'Task_A', bpmnType: 'bpmn:Task', name: 'Review',
  x: 220, y: 78, width: 110, height: 80,
};
const end: BpmnElementState = {
  kind: 'shape', id: 'End_A', bpmnType: 'bpmn:EndEvent',
  x: 430, y: 100, width: 36, height: 36,
};

test('finds connections whose source or target shape is missing', () => {
  const states: BpmnElementState[] = [
    start,
    end,
    { kind: 'connection', id: 'Flow_Valid', bpmnType: 'bpmn:SequenceFlow', sourceId: start.id, targetId: end.id, waypoints: [] },
    { kind: 'connection', id: 'Flow_Missing_Source', bpmnType: 'bpmn:SequenceFlow', sourceId: task.id, targetId: end.id, waypoints: [] },
    { kind: 'connection', id: 'Flow_Missing_Target', bpmnType: 'bpmn:SequenceFlow', sourceId: start.id, targetId: 'Missing', waypoints: [] },
  ];

  assert.deepEqual(findOrphanConnectionIds(states), ['Flow_Missing_Source', 'Flow_Missing_Target']);
});

test('activity deletion wins over a concurrent connection creation and replicas converge', () => {
  const initialDoc = new Y.Doc();
  const initialElements = initialDoc.getMap<BpmnElementState>('bpmn-elements');
  initialElements.set(start.id, start);
  initialElements.set(task.id, task);
  initialElements.set(end.id, end);
  initialElements.set('Flow_Start_Task', {
    kind: 'connection', id: 'Flow_Start_Task', bpmnType: 'bpmn:SequenceFlow',
    sourceId: start.id, targetId: task.id, waypoints: [],
  });

  const initialUpdate = Y.encodeStateAsUpdate(initialDoc);
  const deletingDoc = new Y.Doc();
  const creatingDoc = new Y.Doc();
  Y.applyUpdate(deletingDoc, initialUpdate);
  Y.applyUpdate(creatingDoc, initialUpdate);

  deletingDoc.getMap<BpmnElementState>('bpmn-elements').delete(task.id);
  creatingDoc.getMap<BpmnElementState>('bpmn-elements').set('Flow_Concurrent', {
    kind: 'connection', id: 'Flow_Concurrent', bpmnType: 'bpmn:SequenceFlow',
    sourceId: task.id, targetId: end.id, waypoints: [],
  });

  Y.applyUpdate(deletingDoc, Y.encodeStateAsUpdate(creatingDoc));
  Y.applyUpdate(creatingDoc, Y.encodeStateAsUpdate(deletingDoc));

  const deletingElements = deletingDoc.getMap<BpmnElementState>('bpmn-elements');
  const creatingElements = creatingDoc.getMap<BpmnElementState>('bpmn-elements');
  const orphanIds = findOrphanConnectionIds(deletingElements.values());
  assert.deepEqual(orphanIds, ['Flow_Start_Task', 'Flow_Concurrent']);

  for (const elementId of orphanIds) deletingElements.delete(elementId);
  Y.applyUpdate(creatingDoc, Y.encodeStateAsUpdate(deletingDoc));

  assert.equal(deletingElements.has(task.id), false);
  assert.deepEqual([...deletingElements.keys()].sort(), [...creatingElements.keys()].sort());
  assert.deepEqual(findOrphanConnectionIds(deletingElements.values()), []);

  initialDoc.destroy();
  deletingDoc.destroy();
  creatingDoc.destroy();
});
