// Responsibility: test runner setup. `server-only` throws outside Next.js, so it is stubbed.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: "server-only", replacement: path("./node_modules/server-only/empty.js") },
      { find: /^@\//, replacement: path("./") },
    ],
  },
  // tsconfig.json leaves JSX to Next.js, so tests that import components need it compiled here.
  oxc: { jsx: { runtime: "automatic" } },
  test: { include: ["tests/**/*.test.ts"] },
});
