import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30000,
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:4317', locale: 'it-IT', timezoneId: 'Europe/Rome' },
  webServer: { command: 'node tools/serve.mjs --port 4317 --example', url: 'http://127.0.0.1:4317', reuseExistingServer: false },
  projects: [
    { name: 'iphone', use: { ...devices['iPhone 13'] } },
    { name: 'piccolo', use: { ...devices['Galaxy S8'], viewport: { width: 320, height: 640 } } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }
  ]
});
