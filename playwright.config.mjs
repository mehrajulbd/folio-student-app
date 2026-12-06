import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  projects: [
    { name: "setup", testMatch: "setup.spec.js" },
    { name: "registry", testIgnore: "setup.spec.js", dependencies: ["setup"] },
  ],
  workers: 1,
  retries: 0,
  timeout: 90000,
  reporter: "list",
  use: {
    baseURL: process.env.E2E_URL || "http://127.0.0.1:3127",
    headless: true,
    actionTimeout: 9000,
    launchOptions: process.env.CHROME_PATH
      ? { executablePath: process.env.CHROME_PATH }
      : {},
    trace: "retain-on-failure",
  },
});
