import { defineConfig } from "vitest/config";

// Browser tests of the dark mode (e2e/*.e2e.test.ts). Not part of `npm run ci`: they need a built site being served.
//   cd site/apps/web && npm run build && npx vite preview --port 5187   (ports 5185-5189 only)
//   E2E_BASE_URL=http://localhost:5187 npx vitest run --config vitest.e2e.config.ts
export default defineConfig({
  test: { environment: "node", include: ["e2e/**/*.e2e.test.ts"], testTimeout: 60_000, hookTimeout: 60_000, fileParallelism: false },
});
