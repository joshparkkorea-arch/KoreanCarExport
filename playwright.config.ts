import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  fullyParallel: false,
  timeout: 30000,
  use: {
    baseURL: "http://127.0.0.1:3101",
    headless: true,
    launchOptions: {
      executablePath:
        process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
        (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
    },
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm start",
    url: "http://127.0.0.1:3101/health",
    reuseExistingServer: false,
    timeout: 30000,
    env: {
      CATALOG_MODE: "demo",
      PORT: "3101",
      DATA_DIR: `.data/tests-${Date.now()}`,
      ADMIN_EMAIL: "operator@example.test",
      ADMIN_PASSWORD: "Test-operator-password-123!",
    },
  },
});
