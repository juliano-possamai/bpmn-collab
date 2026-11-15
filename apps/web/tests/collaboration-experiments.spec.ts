import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const passwords: Record<string, string> = {
  alice: process.env.DEMO_ALICE_PASSWORD ?? 'alice-password',
  bob: process.env.DEMO_BOB_PASSWORD ?? 'bob-password',
};

async function signIn(page: import('@playwright/test').Page, username: 'alice' | 'bob', documentName: string) {
  await page.goto(`/?document=${documentName}`);
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(passwords[username]);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'BPMN Process Editor' })).toBeVisible();
  await expect(page.locator('#collaboration-status')).toHaveText('Connected and synchronized.');
}

async function drag(page: import('@playwright/test').Page, elementId: string, dx: number, dy: number) {
  const bounds = await page.locator(`#canvas [data-element-id="${elementId}"]`).boundingBox();
  expect(bounds).not.toBeNull();
  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds!.x + bounds!.width / 2 + dx, bounds!.y + bounds!.height / 2 + dy, { steps: 12 });
  await page.mouse.up();
}

test('converges when two clients move different BPMN elements at the same time (P02)', async ({ page }) => {
  const other = await page.context().newPage();
  const documentName = `e2e-p02-concurrent-${randomUUID()}`;
  await Promise.all([signIn(page, 'alice', documentName), signIn(other, 'bob', documentName)]);

  const initialStart = await page.locator('#canvas [data-element-id="StartEvent_RequestReceived"]').boundingBox();
  const initialTask = await page.locator('#canvas [data-element-id="Task_Review"]').boundingBox();
  expect(initialStart).not.toBeNull();
  expect(initialTask).not.toBeNull();

  await Promise.all([
    drag(page, 'StartEvent_RequestReceived', -40, 45),
    drag(other, 'Task_Review', 55, -35),
  ]);

  const start = page.locator('#canvas [data-element-id="StartEvent_RequestReceived"]');
  const remoteStart = other.locator('#canvas [data-element-id="StartEvent_RequestReceived"]');
  const task = page.locator('#canvas [data-element-id="Task_Review"]');
  const remoteTask = other.locator('#canvas [data-element-id="Task_Review"]');
  await expect.poll(async () => Math.abs(((await start.boundingBox())?.x ?? 0) - ((await remoteStart.boundingBox())?.x ?? 0))).toBeLessThan(1);
  await expect.poll(async () => Math.abs(((await start.boundingBox())?.y ?? 0) - ((await remoteStart.boundingBox())?.y ?? 0))).toBeLessThan(1);
  await expect.poll(async () => Math.abs(((await task.boundingBox())?.x ?? 0) - ((await remoteTask.boundingBox())?.x ?? 0))).toBeLessThan(1);
  await expect.poll(async () => Math.abs(((await task.boundingBox())?.y ?? 0) - ((await remoteTask.boundingBox())?.y ?? 0))).toBeLessThan(1);
  expect((await start.boundingBox())!.x).toBeLessThan(initialStart!.x - 20);
  expect((await task.boundingBox())!.x).toBeGreaterThan(initialTask!.x + 30);
});

test('measures local self-hosted edit-to-render latency across two clients (P06)', async ({ page }, testInfo) => {
  const other = await page.context().newPage();
  const documentName = `e2e-p06-latency-${randomUUID()}`;
  await Promise.all([signIn(page, 'alice', documentName), signIn(other, 'bob', documentName)]);

  const values: number[] = [];
  const editor = page.locator('#canvas [data-element-id="Task_Review"]');
  const remoteTask = other.locator('#canvas [data-element-id="Task_Review"]');
  for (let sample = 0; sample < 30; sample += 1) {
    const name = `Latency sample ${sample}`;
    await editor.dblclick();
    const directEditor = page.locator('.djs-direct-editing-content');
    await directEditor.fill(name);
    const startedAt = await page.evaluate(() => performance.now());
    await directEditor.press('Enter');
    await expect(remoteTask).toContainText(name);
    values.push((await page.evaluate(() => performance.now())) - startedAt);
  }

  const sorted = [...values].sort((left, right) => left - right);
  const percentile = (p: number) => sorted[Math.ceil(p * sorted.length) - 1];
  const median = sorted.length % 2 === 0
    ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
    : sorted[Math.floor(sorted.length / 2)];
  const result = {
    environment: 'Docker Compose on local Windows/WSL2 development host',
    operation: 'task rename, local Enter key to remote browser DOM render',
    samples: values.length,
    medianMs: Number(median.toFixed(2)),
    p95Ms: Number(percentile(0.95).toFixed(2)),
    samplesMs: values.map((value) => Number(value.toFixed(2))),
  };
  console.log(`P06_LATENCY=${JSON.stringify(result)}`);
  await testInfo.attach('p06-latency-results.json', {
    body: Buffer.from(JSON.stringify(result, null, 2)),
    contentType: 'application/json',
  });
});

test('deletion and concurrent connection creation converge without orphan flows (P03)', async ({ page }, testInfo) => {
  const other = await page.context().newPage();
  const documentName = `e2e-p03-delete-connection-${randomUUID()}`;
  await Promise.all([signIn(page, 'alice', documentName), signIn(other, 'bob', documentName)]);

  const initialXml = await readFile(new URL('../public/starter.bpmn', import.meta.url), 'utf8');
  const competingXml = initialXml.replace(
    '    <bpmn:sequenceFlow id="Flow_Start_Review"',
    '    <bpmn:sequenceFlow id="Flow_Concurrent" sourceRef="StartEvent_RequestReceived" targetRef="Task_Review" />\n    <bpmn:sequenceFlow id="Flow_Start_Review"',
  ).replace(
    '      <bpmndi:BPMNEdge id="Edge_Flow_Start_Review"',
    '      <bpmndi:BPMNEdge id="Edge_Flow_Concurrent" bpmnElement="Flow_Concurrent"><di:waypoint x="216" y="198" /><di:waypoint x="280" y="198" /></bpmndi:BPMNEdge>\n      <bpmndi:BPMNEdge id="Edge_Flow_Start_Review"',
  );

  await Promise.all([
    other.locator('#import-file').setInputFiles({
      name: 'concurrent-connection.bpmn',
      mimeType: 'application/xml',
      buffer: Buffer.from(competingXml),
    }),
    (async () => {
      await page.locator('#canvas [data-element-id="Task_Review"]').click();
      await page.keyboard.press('Delete');
    })(),
  ]);

  await expect(page.locator('#canvas [data-element-id="Task_Review"]')).toHaveCount(0);
  await expect(other.locator('#canvas [data-element-id="Task_Review"]')).toHaveCount(0);
  await expect(page.locator('#canvas [data-element-id="Flow_Concurrent"]')).toHaveCount(0);
  await expect(other.locator('#canvas [data-element-id="Flow_Concurrent"]')).toHaveCount(0);

  const downloadPromise = other.waitForEvent('download');
  await other.getByRole('button', { name: 'Export BPMN XML' }).click();
  const download = await downloadPromise;
  const exportPath = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(exportPath);
  const xml = await readFile(exportPath, 'utf8');
  expect(xml).not.toContain('id="Task_Review"');
  expect(xml).not.toContain('targetRef="Task_Review"');
  await other.locator('#import-file').setInputFiles(exportPath);
  await expect(other.locator('#canvas [data-element-id="Task_Review"]')).toHaveCount(0);
  await expect(other.locator('#canvas [data-element-id="Flow_Concurrent"]')).toHaveCount(0);
});
