import { fileURLToPath } from "node:url";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  envDir: fileURLToPath(new URL("./test/workers", import.meta.url)),
  plugins: [cloudflareTest({
    remoteBindings: false,
    wrangler: { configPath: "./test/workers/wrangler.jsonc" },
  })],
  test: {
    include: ["test/workers/**/*.test.js"],
  },
});
