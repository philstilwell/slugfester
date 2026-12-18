import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/site-quality",
  // Run independent files together. Keep tests within each file in order.
  fullyParallel: false,
  workers: 2,
  retries: 0,
  reporter: "line",
  outputDir: ".playwright-results",
  use: {
    baseURL: "http://127.0.0.1:4181",
    browserName: "chromium",
    serviceWorkers: "block",
    trace: "retain-on-failure",
    viewport: { width: 1440, height: 1000 }
  },
  webServer: {
    command: "python3 scripts/serve-site.py --port 4181",
    url: "http://127.0.0.1:4181/",
    // Never test an unrelated checkout left running on the same port.
    reuseExistingServer: false,
    stdout: "ignore",
    stderr: "pipe"
  }
});
