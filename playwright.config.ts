import { existsSync } from 'node:fs'
import { defineConfig } from '@playwright/test'
const port = 4177
const baseURL = 'http://127.0.0.1:' + port + '/signal-lab/'
const chromium =
  process.env.CHROMIUM_PATH ??
  (!process.env.CI && existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)

export default defineConfig({
  testDir: './tests/e2e',
  use: {
    baseURL,
    viewport: { width: 1440, height: 900 },
    locale: 'zh-CN',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', launchOptions: { executablePath: chromium } } },
    {
      name: 'webkit',
      testMatch: /.*(touch|layout|study)\.spec\.ts/,
      use: {
        browserName: 'webkit',
        launchOptions: { executablePath: process.env.WEBKIT_PATH },
      },
    },
  ],
  timeout: 60000,
  workers: 2,
  webServer: { command: 'node tests/serve-pages.mjs', url: baseURL, reuseExistingServer: false },
})
