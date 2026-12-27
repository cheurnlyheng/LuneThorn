import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/browser",
  timeout: 45000,
  expect: { timeout: 7000 },
  workers: 2,
  use: {
    baseURL: "http://127.0.0.1:3190",
    viewport: { width: 360, height: 800 },
    actionTimeout: 8500,
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chrome",
      use: {
        browserName: "chromium",
        channel: "chrome",
        launchOptions: { args: ["--mute-audio"] },
      },
    },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: {
    command: "node tests/local-server.mjs",
    env: { PORT: "3190" },
    url: "http://127.0.0.1:3190",
  },
});
