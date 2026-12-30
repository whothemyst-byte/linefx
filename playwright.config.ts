import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "golden.spec.ts",
  snapshotPathTemplate: "{testDir}/golden.spec.ts-snapshots/{arg}-{platform}{ext}",
  use: {
    browserName: "chromium",
  },
});
