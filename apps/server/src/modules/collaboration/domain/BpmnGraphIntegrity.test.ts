import assert from 'node:assert/strict';
import test from 'node:test';
import * as Y from 'yjs';
import { BpmnGraphElement, findOrphanConnectionIds } from './BpmnGraphIntegrity.js';

const start: BpmnGraphElement = { kind: 'shape', id: 'Start_A' };
const task: BpmnGraphElement = { kind: 'shape', id: 'Task_A' };
const end: BpmnGraphElement = { kind: 'shape', id: 'End_A' };

test('finds connections whose source or target shape is missing', () => {
  const states: BpmnGraphElement[] = [
    start,
    end,
    { kind: 'connection', id: 'Flow_Valid', sourceId: start.id, targetId: end.id },
    { kind: 'connection', id: 'Flow_Missing_Source', sourceId: task.id, targetId: end.id },
    { kind: 'connection', id: 'Flow_Missing_Target', sourceId: start.id, targetId: 'Missing' },
  ];

  assert.deepEqual(findOrphanConnectionIds(states), ['Flow_Missing_Source', 'Flow_Missing_Target']);
});

test('activity deletion wins over a concurrent connection creation and replicas converge', () => {
  const initialDoc = new Y.Doc();
  const initialElements = initialDoc.getMap<BpmnGraphElement>('bpmn-elements');
  initialElements.set(start.id, start);
  initialElements.set(task.id, task);
  initialElements.set(end.id, end);
  initialElements.set('Flow_Start_Task', {
    kind: 'connection', id: 'Flow_Start_Task', sourceId: start.id, targetId: task.id,
  });

  const initialUpdate = Y.encodeStateAsUpdate(initialDoc);
  const deletingDoc = new Y.Doc();
  const creatingDoc = new Y.Doc();
  Y.applyUpdate(deletingDoc, initialUpdate);
  Y.applyUpdate(creatingDoc, initialUpdate);

  deletingDoc.getMap<BpmnGraphElement>('bpmn-elements').delete(task.id);
  creatingDoc.getMap<BpmnGraphElement>('bpmn-elements').set('Flow_Concurrent', {
    kind: 'connection', id: 'Flow_Concurrent', sourceId: task.id, targetId: end.id,
  });

  Y.applyUpdate(deletingDoc, Y.encodeStateAsUpdate(creatingDoc));
  Y.applyUpdate(creatingDoc, Y.encodeStateAsUpdate(deletingDoc));

  const deletingElements = deletingDoc.getMap<BpmnGraphElement>('bpmn-elements');
  const creatingElements = creatingDoc.getMap<BpmnGraphElement>('bpmn-elements');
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
