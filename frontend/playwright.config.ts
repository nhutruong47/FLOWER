import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  // On CI, failures also become GitHub annotations, which can be read without access to the job log.
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: "http://127.0.0.1:15173",
    trace: "on-first-retry",
  },
  webServer: [
    {
      command: "npm run dev --workspace=@flowerchain/storefront -- --host 127.0.0.1 --port 15173 --strictPort",
      url: "http://127.0.0.1:15173",
      reuseExistingServer: false,
    },
    {
      command: "npm run dev --workspace=@flowerchain/admin -- --host 127.0.0.1 --port 15174 --strictPort",
      url: "http://127.0.0.1:15174",
      reuseExistingServer: false,
    },
  ],
});
