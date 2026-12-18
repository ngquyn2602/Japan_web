import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL || "http://localhost:3001";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: {
    timeout: 15_000,
  },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: "uv run --directory ../api python -m app.scripts.e2e_server",
      url: "http://127.0.0.1:8000/health",
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      env: {
        ...process.env,
        APP_ENV: process.env.APP_ENV || "development",
        KOTOBA_DATABASE_URL:
          process.env.KOTOBA_DATABASE_URL || "sqlite:///./.data/playwright_e2e.db",
      },
    },
    {
      command: process.env.CI ? "npm run start -- -p 3001" : "npm run dev",
      url: `${baseURL}/login`,
      reuseExistingServer: !process.env.CI,
      timeout: 90_000,
      env: {
        ...process.env,
        API_INTERNAL_URL: process.env.API_INTERNAL_URL || "http://127.0.0.1:8000",
      },
    },
  ],
});
