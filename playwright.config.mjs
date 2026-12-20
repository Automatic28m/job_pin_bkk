import { defineConfig } from '@playwright/test';

// Tests run against the built site in out/, so run `npm run build` first.
export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  workers: 3,
  use: { baseURL: 'http://localhost:4173', timezoneId: 'Asia/Bangkok', locale: 'en-GB' },
  webServer: { command: 'npm run preview', url: 'http://localhost:4173', reuseExistingServer: false },
});
