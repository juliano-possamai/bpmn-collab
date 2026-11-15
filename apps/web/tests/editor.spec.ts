import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const demoPasswords: Record<string, string> = {
  alice: process.env.DEMO_ALICE_PASSWORD ?? 'asdf000',
  bob: process.env.DEMO_BOB_PASSWORD ?? 'asdf000',
};

async function signInDemoUser(page: import('@playwright/test').Page, username = 'alice', documentName = 'request-review') {
  await page.goto(`/?document=${documentName}`);
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(demoPasswords[username]);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'BPMN Process Editor' })).toBeVisible();
}

test('renders, exports, and reimports the BPMN model', async ({ page }, testInfo) => {
  await signInDemoUser(page);

  await expect(page.getByRole('heading', { name: 'BPMN Process Editor' })).toBeVisible();
  await expect(page.locator('#canvas [data-element-id="Task_Review"]')).toBeVisible();
  await expect(page.locator('.djs-palette')).toBeVisible();

  const layout = await page.evaluate(() => {
    const canvas = document.querySelector('#canvas')!.getBoundingClientRect();
    const viewport = document.querySelector('.djs-container')!.getBoundingClientRect();
    const start = document.querySelector('[data-element-id="StartEvent_RequestReceived"]')!.getBoundingClientRect();
    const end = document.querySelector('[data-element-id="EndEvent_Reviewed"]')!.getBoundingClientRect();
    return {
      diagramWidthRatio: (end.right - start.left) / canvas.width,
      viewportHeightRatio: viewport.height / canvas.height,
    };
  });
  expect(layout.diagramWidthRatio).toBeGreaterThan(0.5);
  expect(layout.viewportHeightRatio).toBeGreaterThan(0.8);

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export BPMN XML' }).click();
  const download = await downloadPromise;
  const exportPath = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(exportPath);

  const exportedXml = await readFile(exportPath, 'utf8');
  expect(exportedXml).toContain('id="Task_Review"');
  expect(exportedXml).toContain('id="Flow_Start_Review"');
  expect(exportedXml).toContain('id="Flow_Review_End"');

  await page.locator('#import-file').setInputFiles(exportPath);

  await expect(page.locator('#canvas [data-element-id="Task_Review"]')).toBeVisible();
  await expect(page.locator('#canvas [data-element-id="Flow_Review_End"]')).toHaveCount(1);
  await expect(page.locator('#editor-status')).toHaveText('Diagram imported successfully.');
});

test('allows editing a task name in the modeler', async ({ page }) => {
  await signInDemoUser(page);
  await expect(page.locator('#editor-status')).toHaveText('Starter diagram loaded.');

  await page.locator('#canvas [data-element-id="Task_Review"]').dblclick();
  const directEditor = page.locator('.djs-direct-editing-content');
  await expect(directEditor).toBeVisible();
  await directEditor.fill('Review request updated');
  await directEditor.press('Enter');

  await expect(page.locator('#canvas [data-element-id="Task_Review"]')).toContainText('Review request updated');
});

test('rejects invalid demo credentials', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Username').fill('alice');
  await page.getByLabel('Password').fill('wrong-password');
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page.locator('#login-status')).toHaveText('Invalid username or password.');
  await expect(page.getByRole('heading', { name: 'BPMN Process Editor' })).toHaveCount(0);
});

test('denies a user access to another user’s private document before sharing its content', async ({ page }) => {
  const unauthorizedClient = await page.context().newPage();
  await signInDemoUser(page, 'alice', 'alice-private');
  await expect(page.locator('#collaboration-status')).toHaveText('Connected and synchronized.');

  await page.locator('#canvas [data-element-id="Task_Review"]').dblclick();
  const directEditor = page.locator('.djs-direct-editing-content');
  await expect(directEditor).toBeVisible();
  await directEditor.fill('Alice private process');
  await directEditor.press('Enter');

  await signInDemoUser(unauthorizedClient, 'bob', 'alice-private');
  await expect(unauthorizedClient.locator('#collaboration-status'))
    .toHaveText('Authentication failed or this account cannot access the document.');
  await expect(unauthorizedClient.locator('#canvas [data-element-id="Task_Review"]'))
    .toContainText('Review request');
  await expect(unauthorizedClient.locator('#canvas [data-element-id="Task_Review"]'))
    .not.toContainText('Alice private process');
});

test('synchronizes a task name between clients without leaking it to another document', async ({ page }) => {
  const documentName = `e2e-p01-${randomUUID()}`;
  const secondClient = await page.context().newPage();
  const isolatedClient = await page.context().newPage();

  await Promise.all([
    signInDemoUser(page, 'alice', documentName),
    signInDemoUser(secondClient, 'bob', documentName),
    signInDemoUser(isolatedClient, 'bob', `e2e-isolated-${randomUUID()}`),
  ]);

  await expect(page.locator('#collaboration-status')).toHaveText('Connected and synchronized.');
  await expect(secondClient.locator('#collaboration-status')).toHaveText('Connected and synchronized.');
  await expect(isolatedClient.locator('#collaboration-status')).toHaveText('Connected and synchronized.');

  await page.locator('#canvas [data-element-id="Task_Review"]').dblclick();
  const directEditor = page.locator('.djs-direct-editing-content');
  await expect(directEditor).toBeVisible();
  await directEditor.fill('Shared review name');
  await directEditor.press('Enter');

  await expect(secondClient.locator('#canvas [data-element-id="Task_Review"]')).toContainText('Shared review name');
  await expect(isolatedClient.locator('#canvas [data-element-id="Task_Review"]')).toContainText('Review request');
});

test('synchronizes shape movement, an imported shape, deletion, and a valid XML round-trip', async ({ page }, testInfo) => {
  const documentName = `e2e-p02-${randomUUID()}`;
  const secondClient = await page.context().newPage();

  await Promise.all([
    signInDemoUser(page, 'alice', documentName),
    signInDemoUser(secondClient, 'bob', documentName),
  ]);
  await expect(page.locator('#collaboration-status')).toHaveText('Connected and synchronized.');
  await expect(secondClient.locator('#collaboration-status')).toHaveText('Connected and synchronized.');

  const task = page.locator('#canvas [data-element-id="Task_Review"]');
  const secondTask = secondClient.locator('#canvas [data-element-id="Task_Review"]');
  const originalBounds = await task.boundingBox();
  expect(originalBounds).not.toBeNull();
  await page.mouse.move(originalBounds!.x + originalBounds!.width / 2, originalBounds!.y + originalBounds!.height / 2);
  await page.mouse.down();
  await page.mouse.move(originalBounds!.x + originalBounds!.width / 2 + 120, originalBounds!.y + originalBounds!.height / 2 + 60, { steps: 8 });
  await page.mouse.up();

  await expect.poll(async () => (await secondTask.boundingBox())?.x ?? 0).toBeGreaterThan(originalBounds!.x + 80);

  const existingTaskCount = await page.locator('#canvas .djs-element[data-element-id^="Task_"]').count();
  const starterXml = await readFile(new URL('../public/starter.bpmn', import.meta.url), 'utf8');
  const diagramWithNewTask = starterXml
    .replace('<bpmn:endEvent id="EndEvent_Reviewed"', '<bpmn:task id="Task_Added" />\n    <bpmn:endEvent id="EndEvent_Reviewed"')
    .replace('<bpmndi:BPMNShape id="Shape_EndEvent_Reviewed"', '<bpmndi:BPMNShape id="Shape_Task_Added" bpmnElement="Task_Added"><dc:Bounds x="540" y="158" width="110" height="80" /></bpmndi:BPMNShape>\n      <bpmndi:BPMNShape id="Shape_EndEvent_Reviewed"');
  await page.locator('#import-file').setInputFiles({
    name: 'diagram-with-new-task.bpmn',
    mimeType: 'application/xml',
    buffer: Buffer.from(diagramWithNewTask),
  });
  const taskElements = page.locator('#canvas .djs-element[data-element-id^="Task_"]');
  await expect(taskElements).toHaveCount(existingTaskCount + 1);
  const remoteAddedTask = secondClient.locator('#canvas [data-element-id="Task_Added"]');
  await expect(remoteAddedTask).toBeVisible();

  await page.locator('#canvas [data-element-id="Task_Added"]').dblclick();
  const addedTaskEditor = page.locator('.djs-direct-editing-content');
  await expect(addedTaskEditor).toBeVisible();
  await addedTaskEditor.fill('Added task');
  await addedTaskEditor.press('Enter');
  await expect(remoteAddedTask).toContainText('Added task');

  await task.click();
  await page.keyboard.press('Delete');
  await expect(secondTask).toHaveCount(0);
  await expect(secondClient.locator('#canvas [data-element-id="Flow_Start_Review"]')).toHaveCount(1);

  const downloadPromise = secondClient.waitForEvent('download');
  await secondClient.getByRole('button', { name: 'Export BPMN XML' }).click();
  const download = await downloadPromise;
  const exportPath = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(exportPath);
  const exportedXml = await readFile(exportPath, 'utf8');
  expect(exportedXml).not.toContain('id="Task_Review"');
  expect(exportedXml).toContain('id="Flow_Start_Review"');
  expect(exportedXml).not.toContain('targetRef="Task_Review"');

  await secondClient.locator('#import-file').setInputFiles(exportPath);
  await expect(secondClient.locator('#canvas [data-element-id="Task_Review"]')).toHaveCount(0);
  await expect(secondClient.locator('#canvas [data-element-id="Task_Added"]')).toBeVisible();
  await expect(secondClient.locator('#canvas [data-element-id="Flow_Start_Review"]')).toHaveCount(1);
});

test('keeps external event labels attached when a shape moves between clients', async ({ page }) => {
  const documentName = `e2e-label-move-${randomUUID()}`;
  const secondClient = await page.context().newPage();

  await Promise.all([
    signInDemoUser(page, 'alice', documentName),
    signInDemoUser(secondClient, 'bob', documentName),
  ]);
  await expect(page.locator('#collaboration-status')).toHaveText('Connected and synchronized.');
  await expect(secondClient.locator('#collaboration-status')).toHaveText('Connected and synchronized.');

  const startEvent = page.locator('#canvas [data-element-id="StartEvent_RequestReceived"]');
  const startLabel = page.locator('#canvas [data-element-id="StartEvent_RequestReceived_label"]');
  const remoteStartLabel = secondClient.locator('#canvas [data-element-id="StartEvent_RequestReceived_label"]');
  const originalShapeBounds = await startEvent.boundingBox();
  const originalLabelBounds = await startLabel.boundingBox();
  expect(originalShapeBounds).not.toBeNull();
  expect(originalLabelBounds).not.toBeNull();

  await page.mouse.move(
    originalShapeBounds!.x + originalShapeBounds!.width / 2,
    originalShapeBounds!.y + originalShapeBounds!.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    originalShapeBounds!.x + originalShapeBounds!.width / 2 + 80,
    originalShapeBounds!.y + originalShapeBounds!.height / 2 + 40,
    { steps: 8 },
  );
  await page.mouse.up();

  await expect.poll(async () => (await remoteStartLabel.boundingBox())?.x ?? 0)
    .toBeGreaterThan(originalLabelBounds!.x + 40);
  await expect.poll(async () => {
    const sourceLabel = await startLabel.boundingBox();
    const remoteLabel = await remoteStartLabel.boundingBox();
    return Math.abs((sourceLabel?.x ?? 0) - (remoteLabel?.x ?? 0));
  }).toBeLessThan(1);
  await expect.poll(async () => {
    const sourceLabel = await startLabel.boundingBox();
    const remoteLabel = await remoteStartLabel.boundingBox();
    return Math.abs((sourceLabel?.y ?? 0) - (remoteLabel?.y ?? 0));
  }).toBeLessThan(1);
});

test('keeps an imported diagram when the starter diagram finishes loading later', async ({ page }) => {
  let releaseStarter!: () => void;
  const starterGate = new Promise<void>((resolve) => {
    releaseStarter = resolve;
  });
  await page.route('**/starter.bpmn', async (route) => {
    await starterGate;
    await route.continue();
  });

  const starterRequest = page.waitForRequest('**/starter.bpmn');
  await signInDemoUser(page, 'alice', `e2e-import-race-${randomUUID()}`);
  await starterRequest;

  const starterXml = await readFile(new URL('../public/starter.bpmn', import.meta.url), 'utf8');
  const importedXml = starterXml
    .replaceAll('Task_Review', 'Task_Imported')
    .replaceAll('Review request', 'Imported request');
  await page.locator('#import-file').setInputFiles({
    name: 'imported.bpmn',
    mimeType: 'application/xml',
    buffer: Buffer.from(importedXml),
  });

  releaseStarter();

  await expect(page.locator('#canvas [data-element-id="Task_Imported"]')).toBeVisible();
  await expect(page.locator('#editor-status')).toHaveText('Diagram imported successfully.');
});

test('keeps the modeler active when the page enters the back-forward cache', async ({ page }) => {
  await signInDemoUser(page);
  await expect(page.locator('#editor-status')).toHaveText('Starter diagram loaded.');

  await page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });

  await page.locator('#canvas [data-element-id="Task_Review"]').dblclick();
  const directEditor = page.locator('.djs-direct-editing-content');
  await expect(directEditor).toBeVisible();
  await directEditor.fill('Editor survived page restore');
  await directEditor.press('Enter');

  await expect(page.locator('#canvas [data-element-id="Task_Review"]')).toContainText('Editor survived page restore');
});
