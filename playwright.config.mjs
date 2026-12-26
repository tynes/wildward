import { defineConfig } from '@playwright/test'
const baseURL = 'http://127.0.0.1:5173'
export default defineConfig({
  use: {
    baseURL,
    viewport: { width: 1280, height: 720 },
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: { command: 'npm run dev', url: baseURL, reuseExistingServer: true },
  workers: 1,
})
