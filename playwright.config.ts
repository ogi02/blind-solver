import { defineConfig, devices } from '@playwright/test'
import { NO_DEVICE } from './e2e/oneDevice.ts'

const port = 4173

// Runs against the production build: `npm run build` first.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Less than the 10 minutes of the job, so that a part that hangs still writes its report.
  globalTimeout: process.env.CI ? 8 * 60_000 : 0,
  reporter: [...(process.env.CI ? ([['github'], ['html', { open: 'never' }]] as const) : ([['list']] as const)), ['./e2e/oneDevice.ts']],
  use: { baseURL: `http://localhost:${port}`, trace: 'on-first-retry' },
  // Every test runs on both, unless a tag names the only one: `test('…', { tag: '@phone' }, …)`.
  // Tag a test `@phone` if the screen size makes no difference to it, such as sync, data and offline,
  // or if it is about phones only, and `@desktop` if it is about wide screens only.
  // Layout, touch, keyboard and navigation belong on both. When in doubt, no tag.
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] }, grepInvert: /@desktop\b/ },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, grepInvert: /@phone\b/ },
    // Empty, unless a test has both tags and would run nowhere. Then e2e/oneDevice.ts fails the run.
    { name: NO_DEVICE, grep: /(?=.*@phone\b)(?=.*@desktop\b)/ },
  ],
  webServer: {
    command: `npm run preview -- --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
  },
})
