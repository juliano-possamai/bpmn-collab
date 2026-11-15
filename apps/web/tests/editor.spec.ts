import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('renders, exports, and reimports the BPMN model', async ({ page }, testInfo) => {
  await page.goto('/');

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
  await page.goto('/');
  await expect(page.locator('#editor-status')).toHaveText('Starter diagram loaded.');

  await page.locator('#canvas [data-element-id="Task_Review"]').dblclick();
  const directEditor = page.locator('.djs-direct-editing-content');
  await expect(directEditor).toBeVisible();
  await directEditor.fill('Review request updated');
  await directEditor.press('Enter');

  await expect(page.locator('#canvas [data-element-id="Task_Review"]')).toContainText('Review request updated');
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
  await page.goto('/');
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
  await page.goto('/');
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
