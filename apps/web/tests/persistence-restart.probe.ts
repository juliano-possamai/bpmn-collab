import { expect, test } from '@playwright/test';

const mode = process.env.PERSISTENCE_PROBE_MODE;
const documentName = process.env.PERSISTENCE_TEST_DOCUMENT ?? 'e2e-persistence-restart';
const expectedName = 'Recovered after server restart';

test('persists a collaboration document across a backend restart', async ({ page }) => {
  test.skip(mode !== 'write' && mode !== 'verify', 'Run with PERSISTENCE_PROBE_MODE=write or verify.');

  await signIn(page);
  await expect(page.locator('#collaboration-status')).toHaveText('Connected and synchronized.');

  const task = page.locator('#canvas [data-element-id="Task_Review"]');
  if (mode === 'write') {
    await task.dblclick();
    const editor = page.locator('.djs-direct-editing-content');
    await expect(editor).toBeVisible();
    await editor.fill(expectedName);
    await editor.press('Enter');
    await expect(task).toContainText(expectedName);
    // Hocuspocus stores consolidated Yjs snapshots after its configured debounce.
    await page.waitForTimeout(1500);
  } else {
    await expect(task).toContainText(expectedName);
  }
});

async function signIn(page: import('@playwright/test').Page): Promise<void> {
  await page.goto(`/?document=${documentName}`);
  await page.getByLabel('Username').fill('alice');
  await page.getByLabel('Password').fill(process.env.DEMO_ALICE_PASSWORD ?? 'alice-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'BPMN Process Editor' })).toBeVisible();
}
