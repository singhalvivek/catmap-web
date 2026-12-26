// eslint.config.mjs — ESLint flat config: Next.js core-web-vitals and TypeScript rules, and the folders lint skips
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // The local e2e server's build folder (see next.config).
    ".next-e2e/**",
  ]),
]);

export default eslintConfig;
