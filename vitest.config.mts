import path from "node:path";
import { defineConfig } from "vitest/config";

// Run tests with `npm test` (scripts/run-vitest.mjs), which works around a
// Windows drive-letter casing issue.
export default defineConfig({
  resolve: {
    alias: {
      "@": path.join(import.meta.dirname, "src"),
      // "server-only" throws outside a React Server environment; tests run in plain Node.
      "server-only": path.join(import.meta.dirname, "tests/stubs/empty.ts"),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
  },
});
