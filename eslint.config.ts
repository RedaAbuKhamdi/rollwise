import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";
import { boundaries } from "./tools/eslint/boundaries.ts";
import { noHardcodedText } from "./tools/eslint/no-hardcoded-text.ts";

export default defineConfig(
  { ignores: ["**/dist/**", "**/node_modules/**"] },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    plugins: {
      "react-hooks": { rules: reactHooks.rules },
      rollwise: { rules: { boundaries, "no-hardcoded-text": noHardcodedText } },
    },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
      "rollwise/boundaries": "error",
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
    },
  },
  {
    files: ["apps/**/*.tsx", "plugins/**/*.tsx"],
    ignores: ["**/*.test.tsx"],
    rules: { "rollwise/no-hardcoded-text": "error" },
  },
);
