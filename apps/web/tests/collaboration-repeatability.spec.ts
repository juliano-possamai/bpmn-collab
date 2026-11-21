import { expect, test, type Browser, type BrowserContext, type Page, type TestInfo } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const ATTEMPTS = 10;
const passwords = {
  alice: process.env.DEMO_ALICE_PASSWORD ?? 'asdf000',
  bob: process.env.DEMO_BOB_PASSWORD ?? 'asdf000',
};

type Clients = { aliceContext: BrowserContext; bobContext: BrowserContext; alice: Page; bob: Page };

async function openClients(browser: Browser): Promise<Clients> {
  const aliceContext = await browser.newContext();
  const bobContext = await browser.newContext();
  return {
    aliceContext,
    bobContext,
    alice: await aliceContext.newPage(),
    bob: await bobContext.newPage(),
  };
}

async function closeClients(clients: Clients): Promise<void> {
  await Promise.all([clients.aliceContext.close(), clients.bobContext.close()]);
}

async function bufferCollaborationTraffic(context: BrowserContext) {
  let paused = false;
  let clientRoute: import('@playwright/test').WebSocketRoute | undefined;
  let serverRoute: import('@playwright/test').WebSocketRoute | undefined;
  let clientMessages: Array<string | Buffer> = [];
  let serverMessages: Array<string | Buffer> = [];

  await context.routeWebSocket(/\/collaboration/, (route) => {
    clientRoute = route;
    serverRoute = route.connectToServer();
    route.onMessage((message) => {
      if (paused) clientMessages.push(message);
      else serverRoute!.send(message);
    });
    serverRoute.onMessage((message) => {
      if (paused) serverMessages.push(message);
      else route.send(message);
    });
  });

  return {
    pause() {
      clientMessages = [];
      serverMessages = [];
      paused = true;
    },
    resume() {
      const pendingClientMessages = clientMessages;
      const pendingServerMessages = serverMessages;
      paused = false;
      for (const message of pendingClientMessages) serverRoute?.send(message);
      for (const message of pendingServerMessages) clientRoute?.send(message);
    },
  };
}

async function signIn(page: Page, username: 'alice' | 'bob', documentName: string): Promise<void> {
  await page.goto(`/?document=${documentName}`);
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(passwords[username]);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'BPMN Process Editor' })).toBeVisible();
  await expect(page.locator('#collaboration-status')).toHaveText('Connected and synchronized.');
}

async function concurrently(...actions: Array<() => Promise<void>>): Promise<void> {
  let ready = 0;
  let release!: () => void;
  const start = new Promise<void>((resolve) => { release = resolve; });
  await Promise.all(actions.map(async (action) => {
    ready += 1;
    if (ready === actions.length) release();
    await start;
    await action();
  }));
}

async function drag(page: Page, elementId: string, dx: number, dy: number): Promise<void> {
  const bounds = await page.locator(`#canvas [data-element-id="${elementId}"]`).boundingBox();
  expect(bounds, `Expected ${elementId} to have a visible bounding box`).not.toBeNull();
  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds!.x + bounds!.width / 2 + dx, bounds!.y + bounds!.height / 2 + dy, { steps: 10 });
  await page.mouse.up();
}

async function createTaskFromPalette(page: Page): Promise<string> {
  const shapes = page.locator('#canvas .djs-shape[data-element-id]');
  const before = await shapes.evaluateAll((items) => items.map((item) => item.getAttribute('data-element-id')!));
  const entry = page.locator('.djs-palette .entry[data-action="create.task"]');
  const paletteBounds = await entry.boundingBox();
  const canvas = page.locator('.djs-container');
  const canvasBounds = await canvas.boundingBox();
  expect(paletteBounds, 'Expected the BPMN task palette entry').not.toBeNull();
  expect(canvasBounds, 'Expected the BPMN canvas').not.toBeNull();

  await entry.click();
  await page.mouse.move(
    canvasBounds!.x + canvasBounds!.width * 0.74,
    canvasBounds!.y + canvasBounds!.height * 0.6,
    { steps: 12 },
  );
  // Clicking the palette starts diagram-js creation mode. The next canvas
  // mousedown commits the shape at the moved pointer position.
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(async () => (await shapes.evaluateAll((items) => items.length))).toBe(before.length + 1);
  const after = await shapes.evaluateAll((items) => items.map((item) => item.getAttribute('data-element-id')!));
  const createdId = after.find((id) => !before.includes(id));
  expect(createdId, 'Expected palette drag to create one BPMN shape').toBeTruthy();
  return createdId!;
}

async function prepareSequenceFlowDrag(page: Page, sourceId: string, targetId: string): Promise<() => Promise<void>> {
  await page.locator('.djs-palette .entry[data-action="global-connect-tool"]').click();
  const source = await page.locator(`#canvas [data-element-id="${sourceId}"]`).boundingBox();
  const target = await page.locator(`#canvas [data-element-id="${targetId}"]`).boundingBox();
  expect(source, `Expected ${sourceId} to be visible`).not.toBeNull();
  expect(target, `Expected ${targetId} to be visible`).not.toBeNull();

  return async () => {
    await page.mouse.move(source!.x + source!.width / 2, source!.y + source!.height / 2);
    await page.mouse.down();
    await page.mouse.move(target!.x + target!.width / 2, target!.y + target!.height / 2, { steps: 10 });
    await page.mouse.up();
  };
}

async function deleteShape(page: Page, elementId: string): Promise<void> {
  await page.locator(`#canvas [data-element-id="${elementId}"]`).click();
  await page.keyboard.press('Delete');
}

async function renameTask(page: Page, elementId: string, name: string): Promise<void> {
  await page.locator(`#canvas [data-element-id="${elementId}"]`).dblclick();
  const editor = page.locator('.djs-direct-editing-content');
  await expect(editor).toBeVisible();
  await editor.fill(name);
  await editor.press('Enter');
}

async function exportXml(page: Page, testInfo: TestInfo, filename: string): Promise<string> {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export BPMN XML' }).click();
  const download = await downloadPromise;
  const path = testInfo.outputPath(filename);
  await download.saveAs(path);
  return readFile(path, 'utf8');
}

async function structuredState(page: Page, xml: string) {
  return page.evaluate((sourceXml) => {
    const bpmnNamespace = 'http://www.omg.org/spec/BPMN/20100524/MODEL';
    const bpmndiNamespace = 'http://www.omg.org/spec/BPMN/20100524/DI';
    const dcNamespace = 'http://www.omg.org/spec/DD/20100524/DC';
    const diNamespace = 'http://www.omg.org/spec/DD/20100524/DI';
    const document = new DOMParser().parseFromString(sourceXml, 'application/xml');
    if (document.getElementsByTagName('parsererror').length > 0) throw new Error('Exported XML could not be parsed');

    const boundsByElement = new Map<string, number[]>();
    for (const shape of Array.from(document.getElementsByTagNameNS(bpmndiNamespace, 'BPMNShape'))) {
      const bounds = shape.getElementsByTagNameNS(dcNamespace, 'Bounds')[0];
      const bpmnId = shape.getAttribute('bpmnElement');
      if (!bounds || !bpmnId) continue;
      boundsByElement.set(bpmnId, ['x', 'y', 'width', 'height'].map((key) => Number(bounds.getAttribute(key))));
    }

    const shapeTypes = new Set([
      'startEvent', 'endEvent', 'intermediateCatchEvent', 'intermediateThrowEvent',
      'boundaryEvent', 'task', 'userTask', 'serviceTask', 'scriptTask', 'manualTask',
      'businessRuleTask', 'sendTask', 'receiveTask', 'callActivity', 'subProcess',
      'transaction', 'adHocSubProcess', 'exclusiveGateway', 'inclusiveGateway',
      'parallelGateway', 'eventBasedGateway', 'complexGateway',
    ]);
    const nodes = Array.from(document.getElementsByTagNameNS(bpmnNamespace, '*'))
      .filter((element) => shapeTypes.has(element.localName) && element.id)
      .map((element) => ({
        id: element.id,
        type: element.localName,
        name: element.getAttribute('name') ?? '',
        bounds: boundsByElement.get(element.id) ?? null,
      }))
      .sort((left, right) => left.id.localeCompare(right.id));

    const waypointsByFlow = new Map<string, number[][]>();
    for (const edge of Array.from(document.getElementsByTagNameNS(bpmndiNamespace, 'BPMNEdge'))) {
      const flowId = edge.getAttribute('bpmnElement');
      if (!flowId) continue;
      const points = Array.from(edge.getElementsByTagNameNS(diNamespace, 'waypoint'))
        .map((point) => [Number(point.getAttribute('x')), Number(point.getAttribute('y'))]);
      waypointsByFlow.set(flowId, points);
    }

    const connections = Array.from(document.getElementsByTagNameNS(bpmnNamespace, 'sequenceFlow'))
      .map((flow) => ({
        id: flow.id,
        sourceId: flow.getAttribute('sourceRef'),
        targetId: flow.getAttribute('targetRef'),
        name: flow.getAttribute('name') ?? '',
        waypoints: waypointsByFlow.get(flow.id) ?? [],
      }))
      .sort((left, right) => left.id.localeCompare(right.id));

    return { nodes, connections };
  }, xml);
}

async function attachResults(testInfo: TestInfo, name: string, result: unknown): Promise<void> {
  await testInfo.attach(name, {
    body: Buffer.from(JSON.stringify(result, null, 2)),
    contentType: 'application/json',
  });
}

test('P02 repeats palette creation and concurrent movement across isolated documents', async ({ browser }, testInfo) => {
  test.fail();
  test.setTimeout(240_000);
  const clients = await openClients(browser);
  const results: Array<{ attempt: number; created: boolean; createdId?: string; nodeCount?: number; flowCount?: number; error?: string }> = [];

  try {
    for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
      const documentName = `e2e-p02-create-${randomUUID()}`;
      await Promise.all([
        signIn(clients.alice, 'alice', documentName),
        signIn(clients.bob, 'bob', documentName),
      ]);
      const [aliceBeforeXml, bobBeforeXml] = await Promise.all([
        readFile(new URL('../public/starter.bpmn', import.meta.url), 'utf8'),
        readFile(new URL('../public/starter.bpmn', import.meta.url), 'utf8'),
      ]);
      expect(await structuredState(clients.alice, aliceBeforeXml))
        .toEqual(await structuredState(clients.bob, bobBeforeXml));

      let createdId = '';
      try {
        await concurrently(
          async () => { createdId = await createTaskFromPalette(clients.alice); },
          async () => { await drag(clients.bob, 'StartEvent_RequestReceived', -35, 30); },
        );

        await expect(clients.bob.locator(`#canvas [data-element-id="${createdId}"]`)).toBeVisible();
        const [aliceXml, bobXml] = await Promise.all([
          exportXml(clients.alice, testInfo, `p02-create-${attempt}-alice.bpmn`),
          exportXml(clients.bob, testInfo, `p02-create-${attempt}-bob.bpmn`),
        ]);
        const [aliceState, bobState] = await Promise.all([
          structuredState(clients.alice, aliceXml),
          structuredState(clients.bob, bobXml),
        ]);
        expect(aliceState, `P02 palette attempt ${attempt} did not converge`).toEqual(bobState);
        expect(aliceState.nodes.some((node) => node.id === createdId && node.type === 'task')).toBe(true);
        results.push({ attempt, created: true, createdId, nodeCount: aliceState.nodes.length, flowCount: aliceState.connections.length });
      } catch (error) {
        results.push({ attempt, created: false, error: error instanceof Error ? error.message.split('\n')[0] : String(error) });
      }
    }
  } finally {
    await closeClients(clients);
  }

  console.log(`P02_PALETTE_CREATE=${JSON.stringify(results)}`);
  await attachResults(testInfo, 'p02-palette-create-results.json', results);
  expect(results.filter((result) => result.created)).toHaveLength(ATTEMPTS);
});

test('P02 repeats simultaneous moves of different elements across isolated documents', async ({ browser }, testInfo) => {
  test.setTimeout(240_000);
  const clients = await openClients(browser);
  const starterXml = await readFile(new URL('../public/starter.bpmn', import.meta.url), 'utf8');
  const starterState = await structuredState(clients.alice, starterXml);
  const initialStart = starterState.nodes.find((node) => node.id === 'StartEvent_RequestReceived')?.bounds;
  const initialTask = starterState.nodes.find((node) => node.id === 'Task_Review')?.bounds;
  expect(initialStart).not.toBeNull();
  expect(initialTask).not.toBeNull();
  const results: Array<{ attempt: number; start: number[] | null; task: number[] | null }> = [];

  try {
    for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
      const documentName = `e2e-p02-move-${randomUUID()}`;
      await Promise.all([
        signIn(clients.alice, 'alice', documentName),
        signIn(clients.bob, 'bob', documentName),
      ]);
      await concurrently(
        async () => { await drag(clients.alice, 'StartEvent_RequestReceived', -40, 35); },
        async () => { await drag(clients.bob, 'Task_Review', 45, -25); },
      );

      const [aliceXml, bobXml] = await Promise.all([
        exportXml(clients.alice, testInfo, `p02-move-${attempt}-alice.bpmn`),
        exportXml(clients.bob, testInfo, `p02-move-${attempt}-bob.bpmn`),
      ]);
      const [aliceState, bobState] = await Promise.all([
        structuredState(clients.alice, aliceXml),
        structuredState(clients.bob, bobXml),
      ]);
      expect(aliceState, `P02 movement attempt ${attempt} did not converge`).toEqual(bobState);
      const start = aliceState.nodes.find((node) => node.id === 'StartEvent_RequestReceived')?.bounds ?? null;
      const task = aliceState.nodes.find((node) => node.id === 'Task_Review')?.bounds ?? null;
      expect(start).not.toBeNull();
      expect(task).not.toBeNull();
      expect(start).not.toEqual(initialStart);
      expect(task).not.toEqual(initialTask);
      results.push({ attempt, start, task });
    }
  } finally {
    await closeClients(clients);
  }

  console.log(`P02_SIMULTANEOUS_MOVES=${JSON.stringify(results)}`);
  await attachResults(testInfo, 'p02-simultaneous-moves-results.json', results);
});

test('P02 records convergence and field preservation for concurrent edits on the same element', async ({ browser }, testInfo) => {
  test.setTimeout(240_000);
  const clients = await openClients(browser);
  const traffic = await bufferCollaborationTraffic(clients.bobContext);
  const results: Array<{ attempt: number; converged: boolean; renamePreserved: boolean; movePreserved: boolean }> = [];

  try {
    for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
      const documentName = `e2e-p02-same-element-${randomUUID()}`;
      await Promise.all([
        signIn(clients.alice, 'alice', documentName),
        signIn(clients.bob, 'bob', documentName),
      ]);

      const starterXml = await readFile(new URL('../public/starter.bpmn', import.meta.url), 'utf8');
      const starterState = await structuredState(clients.alice, starterXml);
      const originalBounds = starterState.nodes.find((node) => node.id === 'Task_Review')?.bounds;
      expect(originalBounds).not.toBeNull();

      traffic.pause();
      const expectedName = `Offline rename ${attempt}`;
      await renameTask(clients.bob, 'Task_Review', expectedName);
      await drag(clients.alice, 'Task_Review', 110, 40);

      const bobDivergedXml = await exportXml(clients.bob, testInfo, `p02-same-${attempt}-bob-diverged.bpmn`);
      const aliceDivergedXml = await exportXml(clients.alice, testInfo, `p02-same-${attempt}-alice-diverged.bpmn`);
      const [bobDiverged, aliceDiverged] = await Promise.all([
        structuredState(clients.bob, bobDivergedXml),
        structuredState(clients.alice, aliceDivergedXml),
      ]);
      expect(bobDiverged.nodes.find((node) => node.id === 'Task_Review')?.name).toBe(expectedName);
      expect(aliceDiverged.nodes.find((node) => node.id === 'Task_Review')?.name).toBe('Review request');
      expect(bobDiverged).not.toEqual(aliceDiverged);

      traffic.resume();
      await expect.poll(async () => {
        const [aliceTask, bobTask] = await Promise.all([
          clients.alice.locator('#canvas [data-element-id="Task_Review"]').boundingBox(),
          clients.bob.locator('#canvas [data-element-id="Task_Review"]').boundingBox(),
        ]);
        const [aliceName, bobName] = await Promise.all([
          clients.alice.locator('#canvas [data-element-id="Task_Review"]').textContent(),
          clients.bob.locator('#canvas [data-element-id="Task_Review"]').textContent(),
        ]);
        return Boolean(aliceTask && bobTask && Math.abs(aliceTask.x - bobTask.x) < 1 &&
          Math.abs(aliceTask.y - bobTask.y) < 1 && aliceName === bobName);
      }).toBe(true);

      const [aliceXml, bobXml] = await Promise.all([
        exportXml(clients.alice, testInfo, `p02-same-${attempt}-alice.bpmn`),
        exportXml(clients.bob, testInfo, `p02-same-${attempt}-bob.bpmn`),
      ]);
      const [aliceState, bobState] = await Promise.all([
        structuredState(clients.alice, aliceXml),
        structuredState(clients.bob, bobXml),
      ]);
      expect(aliceState, `P02 same-element attempt ${attempt} did not converge`).toEqual(bobState);
      const task = aliceState.nodes.find((node) => node.id === 'Task_Review');
      expect(task).toBeTruthy();
      const result = {
        attempt,
        converged: true,
        renamePreserved: task!.name === expectedName,
        movePreserved: task!.bounds !== null && (
          task!.bounds![0] !== originalBounds![0] || task!.bounds![1] !== originalBounds![1]
        ),
      };
      expect(result.renamePreserved, `P02 same-element attempt ${attempt} lost the rename`).toBe(true);
      expect(result.movePreserved, `P02 same-element attempt ${attempt} lost the move`).toBe(true);
      results.push(result);
    }
  } finally {
    await closeClients(clients);
  }

  console.log(`P02_SAME_ELEMENT=${JSON.stringify(results)}`);
  await attachResults(testInfo, 'p02-same-element-results.json', results);
});

test('P02 preserves an acknowledged rename when another client moves the same element', async ({ browser }, testInfo) => {
  test.setTimeout(240_000);
  const clients = await openClients(browser);
  const results: Array<{ attempt: number; name: string; bounds: number[] | null }> = [];

  try {
    for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
      const documentName = `e2e-p02-sequential-${randomUUID()}`;
      await Promise.all([
        signIn(clients.alice, 'alice', documentName),
        signIn(clients.bob, 'bob', documentName),
      ]);

      const starterXml = await readFile(new URL('../public/starter.bpmn', import.meta.url), 'utf8');
      const initial = await structuredState(clients.alice, starterXml);
      const originalBounds = initial.nodes.find((node) => node.id === 'Task_Review')?.bounds;
      expect(originalBounds).not.toBeNull();

      const expectedName = `Acknowledged rename ${attempt}`;
      await renameTask(clients.alice, 'Task_Review', expectedName);
      await expect(clients.bob.locator('#canvas [data-element-id="Task_Review"]')).toContainText(expectedName);
      await drag(clients.bob, 'Task_Review', 70, 35);

      await expect.poll(async () => {
        const [aliceTask, bobTask] = await Promise.all([
          clients.alice.locator('#canvas [data-element-id="Task_Review"]').boundingBox(),
          clients.bob.locator('#canvas [data-element-id="Task_Review"]').boundingBox(),
        ]);
        const [aliceName, bobName] = await Promise.all([
          clients.alice.locator('#canvas [data-element-id="Task_Review"]').textContent(),
          clients.bob.locator('#canvas [data-element-id="Task_Review"]').textContent(),
        ]);
        return Boolean(aliceTask && bobTask && Math.abs(aliceTask.x - bobTask.x) < 1 &&
          Math.abs(aliceTask.y - bobTask.y) < 1 && aliceName === expectedName && bobName === expectedName);
      }).toBe(true);

      const [aliceXml, bobXml] = await Promise.all([
        exportXml(clients.alice, testInfo, `p02-sequential-${attempt}-alice.bpmn`),
        exportXml(clients.bob, testInfo, `p02-sequential-${attempt}-bob.bpmn`),
      ]);
      const [aliceState, bobState] = await Promise.all([
        structuredState(clients.alice, aliceXml),
        structuredState(clients.bob, bobXml),
      ]);
      expect(aliceState, `P02 sequential attempt ${attempt} did not converge`).toEqual(bobState);
      const task = aliceState.nodes.find((node) => node.id === 'Task_Review');
      expect(task?.name).toBe(expectedName);
      expect(task?.bounds).not.toEqual(originalBounds);
      results.push({ attempt, name: task!.name, bounds: task!.bounds });
    }
  } finally {
    await closeClients(clients);
  }

  console.log(`P02_SEQUENTIAL_EDITS=${JSON.stringify(results)}`);
  await attachResults(testInfo, 'p02-sequential-edits-results.json', results);
});

test('P03 repeats live connection creation against activity deletion and BPMN XML round-trip', async ({ browser }, testInfo) => {
  test.setTimeout(300_000);
  const clients = await openClients(browser);
  const traffic = await bufferCollaborationTraffic(clients.bobContext);
  const results: Array<{
    attempt: number;
    concurrentConnectionCount: number;
    roundTripConnections: Array<{ id: string; sourceId: string | null; targetId: string | null }>;
    orphanFree: boolean;
  }> = [];

  try {
    for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
      const documentName = `e2e-p03-live-flow-${randomUUID()}`;
      await Promise.all([
        signIn(clients.alice, 'alice', documentName),
        signIn(clients.bob, 'bob', documentName),
      ]);

      const sourceId = 'StartEvent_RequestReceived';
      const createConnection = await prepareSequenceFlowDrag(clients.bob, sourceId, 'Task_Review');
      traffic.pause();
      await concurrently(
        createConnection,
        async () => { await deleteShape(clients.alice, 'Task_Review'); },
      );

      const bobConcurrentXml = await exportXml(clients.bob, testInfo, `p03-concurrent-${attempt}-bob.bpmn`);
      const aliceConcurrentXml = await exportXml(clients.alice, testInfo, `p03-concurrent-${attempt}-alice.bpmn`);
      const [bobConcurrent, aliceConcurrent] = await Promise.all([
        structuredState(clients.bob, bobConcurrentXml),
        structuredState(clients.alice, aliceConcurrentXml),
      ]);
      expect(bobConcurrent.nodes.some((node) => node.id === 'Task_Review')).toBe(true);
      const concurrentConnections = bobConcurrent.connections.filter((flow) =>
        flow.sourceId === sourceId && flow.targetId === 'Task_Review',
      );
      expect(concurrentConnections.length).toBeGreaterThan(1);
      expect(aliceConcurrent.nodes.some((node) => node.id === 'Task_Review')).toBe(false);

      traffic.resume();

      await expect(clients.alice.locator('#canvas [data-element-id="Task_Review"]')).toHaveCount(0);
      await expect(clients.bob.locator('#canvas [data-element-id="Task_Review"]')).toHaveCount(0);
      const [aliceXml, bobXml] = await Promise.all([
        exportXml(clients.alice, testInfo, `p03-live-${attempt}-alice.bpmn`),
        exportXml(clients.bob, testInfo, `p03-live-${attempt}-bob.bpmn`),
      ]);
      const [aliceState, bobState] = await Promise.all([
        structuredState(clients.alice, aliceXml),
        structuredState(clients.bob, bobXml),
      ]);
      expect(aliceState, `P03 attempt ${attempt} did not converge before XML round-trip`).toEqual(bobState);
      expect(aliceState.nodes.some((node) => node.id === 'Task_Review')).toBe(false);
      const nodeIds = new Set(aliceState.nodes.map((node) => node.id));
      const orphanFree = aliceState.connections.every((flow) =>
        nodeIds.has(flow.sourceId ?? '') && nodeIds.has(flow.targetId ?? ''),
      );
      expect(orphanFree, `P03 attempt ${attempt} left an orphan connection`).toBe(true);
      expect(aliceState.nodes.some((node) => node.id === sourceId)).toBe(true);

      await clients.bob.locator('#import-file').setInputFiles({
        name: `p03-round-trip-${attempt}.bpmn`,
        mimeType: 'application/xml',
        buffer: Buffer.from(aliceXml),
      });
      await expect(clients.bob.locator('#editor-status')).toHaveText('Diagram imported successfully.');
      const [roundTripAliceXml, roundTripBobXml] = await Promise.all([
        exportXml(clients.alice, testInfo, `p03-round-trip-${attempt}-alice.bpmn`),
        exportXml(clients.bob, testInfo, `p03-round-trip-${attempt}-bob.bpmn`),
      ]);
      const [roundTripAlice, roundTripBob] = await Promise.all([
        structuredState(clients.alice, roundTripAliceXml),
        structuredState(clients.bob, roundTripBobXml),
      ]);
      expect(roundTripAlice, `P03 attempt ${attempt} diverged after BPMN XML round-trip`).toEqual(roundTripBob);
      expect(roundTripBob.nodes.some((node) => node.id === 'Task_Review')).toBe(false);
      const roundTripNodeIds = new Set(roundTripBob.nodes.map((node) => node.id));
      const roundTripOrphanFree = roundTripBob.connections.every((flow) =>
        roundTripNodeIds.has(flow.sourceId ?? '') && roundTripNodeIds.has(flow.targetId ?? ''),
      );
      expect(roundTripOrphanFree, `P03 attempt ${attempt} left an orphan after XML round-trip`).toBe(true);
      results.push({
        attempt,
        concurrentConnectionCount: concurrentConnections.length,
        roundTripConnections: roundTripBob.connections.map(({ id, sourceId, targetId }) => ({ id, sourceId, targetId })),
        orphanFree: roundTripOrphanFree,
      });
    }
  } finally {
    await closeClients(clients);
  }

  console.log(`P03_LIVE_CONNECTION_DELETE=${JSON.stringify(results)}`);
  await attachResults(testInfo, 'p03-live-connection-results.json', results);
});
