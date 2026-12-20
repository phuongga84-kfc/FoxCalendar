import { defineConfig } from "@playwright/test";
import config from "../playwright.config";
export default defineConfig({
  ...config,
  use: { ...config.use, baseURL: "http://localhost:5186", actionTimeout: 15000 },
  outputDir: "../.data/php-results",
  testDir: "../tests/e2e",
  webServer: {
    command:
      "npm exec -- vite preview --outDir ../.data/php-dist --port 5186 --strictPort",
    cwd: process.cwd(),
    url: "http://localhost:5186",
    env: { PORT: "4324" },
  },
});

