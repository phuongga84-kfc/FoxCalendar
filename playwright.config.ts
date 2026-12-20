import { defineConfig } from "@playwright/test";
const baseURL = "http://localhost:5185";
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 90000,
  use: {
    actionTimeout: 6000,
    baseURL,
    channel: process.env.FOX_BROWSER_CHANNEL || "chrome",
    timezoneId: "America/New_York",
  },
  webServer: [
    {
      command: "npm run local",
      url: "http://127.0.0.1:4323/api/health",
      env: { NODE_ENV: "test", ORIGIN: baseURL, PORT: "4323" },
      timeout: 120000,
    },
    {
      command: "npm exec -- vite preview --port 5185 --strictPort",
      url: baseURL,
      env: { PORT: "4323" },
    },
  ],
});
