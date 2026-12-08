import microbit from "@microbit/eslint-config/react";
import storybook from "eslint-plugin-storybook";
import translationSafeText from "./eslint-rules/translation-safe-text.mjs";

export default [
  {
    // Build scripts kept in plain JS.
    ignores: ["bin"],
  },
  ...microbit,
  ...storybook.configs["flat/recommended"],
  {
    // Judge the source against the oldest React the packages support, not
    // whatever happens to be installed.
    settings: { "react-x": { version: "18.3.1" } },
  },
  {
    // Library components only: stories and tests render fixed content.
    files: ["packages/*/src/**/*.tsx"],
    plugins: { microbit: translationSafeText },
    rules: { "microbit/translation-safe-text": "error" },
  },
  {
    // Test fixtures assemble static children arrays where the runtime key
    // warning is not what the tests exercise.
    files: ["**/tests/**"],
    rules: {
      "@eslint-react/no-missing-key": "off",
    },
  },
];
