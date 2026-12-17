import { defineConfig } from '@playwright/test';
import type { TestOptions } from './src/fixtures/test';
import { BASE_URL, chromeLaunchOptions } from './src/support/site';

export default defineConfig<TestOptions>({
  testDir: './tests',
  globalSetup: './src/setup/global-setup.ts',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  // All member tests share one real account and create real orders: run them one by one.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    channel: chromeLaunchOptions.channel,
    launchOptions: { args: chromeLaunchOptions.args, ignoreDefaultArgs: chromeLaunchOptions.ignoreDefaultArgs },
    locale: 'th-TH',
    timezoneId: 'Asia/Bangkok',
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'guest', testMatch: /.*\.guest\.spec\.ts/, use: { account: 'guest' } },
    { name: 'member', testMatch: /.*\.member\.spec\.ts/, use: { account: 'member' } },
  ],
});
