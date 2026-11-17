import { defineConfig } from "vitest/config";

// Runs after `react-router build`: checks the written HTML files.
export default defineConfig({ test: { environment: "node", include: ["verify/**/*.test.ts"] } });
