import { defineConfig } from '@playwright/test';

// Uses the locally installed Google Chrome (no browser download).
// BASE_URL lets the same suite run against the hosted app.
export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  workers: 1,
  reporter: 'list',
  use: { baseURL: process.env.BASE_URL ?? 'http://localhost:5175', channel: 'chrome', viewport: { width: 1440, height: 900 } },
  webServer: process.env.BASE_URL ? undefined : { command: 'npx vite --port 5175 --strictPort', url: 'http://localhost:5175', reuseExistingServer: true },
});
