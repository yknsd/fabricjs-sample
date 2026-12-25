import { defineConfig, devices } from '@playwright/test'

const isCI = !!process.env.CI
const baseURL = 'http://localhost:4173'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  timeout: 15_000,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    actionTimeout: 5_000,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'vite build && vite preview --port 4173 --strictPort',
    url: baseURL,
    reuseExistingServer: !isCI,
  },
})
