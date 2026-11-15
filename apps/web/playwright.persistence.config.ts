import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: 'persistence-restart.probe.ts',
  reporter: 'list',
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://web:5173',
    browserName: 'chromium',
    headless: true,
  },
});
