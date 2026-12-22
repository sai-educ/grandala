import { defineConfig } from '@playwright/test'

export default defineConfig({
  testMatch: 'tests/view.spec.js',
  workers: 1,
  timeout: 60000,
  use: { launchOptions: { args: ['--enable-unsafe-swiftshader'] } },
  webServer: [
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5197 --strictPort --bypass-lock',
      url: 'http://127.0.0.1:5197',
    },
    {
      command: 'npm run preview -- --host 127.0.0.1 --port 4197 --strictPort --bypass-lock',
      url: 'http://127.0.0.1:4197',
    },
  ],
})
