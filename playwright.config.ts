import { defineConfig, devices } from '@playwright/test';

// Locally we use the installed Chrome; CI can set PW_CHROMIUM=1 after `npx playwright install chromium`.
const channel = process.env.PW_CHROMIUM ? undefined : 'chrome';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  fullyParallel: true,
  workers: process.env.CI ? 2 : 2,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4321', trace: 'retain-on-failure', channel },
  webServer: { command: 'npx astro preview --port 4321', url: 'http://localhost:4321', reuseExistingServer: true, timeout: 60_000 },
  projects: [{ name: 'chrome', use: { ...devices['Desktop Chrome'], channel } }],
});
