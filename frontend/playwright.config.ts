import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: process.env.COMPRESSAI_TEST_URL ?? 'http://127.0.0.1:5173',
    channel: process.env.COMPRESSAI_BROWSER ?? 'chrome',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
})
