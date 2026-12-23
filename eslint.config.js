// Shared lint rules for the TypeScript packages. The Expo app keeps its own config in apps/mobile.
import js from "@eslint/js";
import next from "@next/eslint-plugin-next";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import path from "node:path";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([
    "**/dist",
    "**/coverage",
    "**/drizzle",
    "**/cdk.out",
    "**/.next",
    "**/next-env.d.ts",
    "**/playwright-report",
    "**/test-results",
    "**/storybook-static",
    "apps/mobile",
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node } },
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
  {
    // CloudFront Functions: plain scripts whose global `handler` the service calls.
    files: ["infra/functions/*.js"],
    languageOptions: { sourceType: "script", globals: {} },
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { varsIgnorePattern: "^handler$" }],
    },
  },
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks, "@next/next": next, "jsx-a11y": jsxA11y },
    settings: { next: { rootDir: path.join(import.meta.dirname, "apps/web") } },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...next.configs["core-web-vitals"].rules,
      ...jsxA11y.flatConfigs.recommended.rules,
    },
  },
]);
