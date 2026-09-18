import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores(["**/node_modules/**", "**/build/**", "**/dist/**", "**/.react-router/**", "**/coverage/**"]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [js.configs.recommended, tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      globals: { ...globals.node },
      parserOptions: {
        projectService: { allowDefaultProject: ["eslint.config.js"] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ["eslint.config.js"],
    extends: [js.configs.recommended],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    // three.js only in client-only modules (app/three/*.client.ts), loaded after hydration on "/". Tests may import it.
    files: ["apps/web/**/*.{ts,tsx}"],
    ignores: ["apps/web/app/three/**/*.client.ts", "apps/web/**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [{ name: "three", message: "Import three.js only from app/three/*.client.ts (loaded after hydration)." }],
          patterns: [{ group: ["three/*"], message: "Import three.js only from app/three/*.client.ts (loaded after hydration)." }],
        },
      ],
    },
  },
);
