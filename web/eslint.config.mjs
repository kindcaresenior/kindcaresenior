// eslint.config.mjs
import tseslint from "@typescript-eslint/eslint-plugin";
import tsParser from "@typescript-eslint/parser";
import vueParser from "vue-eslint-parser";
import vuePlugin from "eslint-plugin-vue";

export default [
  {
    files: ["**/*.ts", "**/.ts", "!dist/**"],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
      },
    },
    plugins: {
      "@typescript-eslint": tseslint,
    },
    rules: {
      "semi": ["error", "always"],
      "quotes": ["error", "double"],
      "comma-dangle": ["error", "only-multiline"],
      "no-console": "warn",
      "no-debugger": "error",
    },
  },
  {
    files: ["**/*.js", "**/.js", "!dist/**"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
    },
    rules: {
      "no-console": "warn",
    },
  },
  {
    files: ["**/*.vue", "!dist/**"],
    languageOptions: {
      parser: vueParser,
    },
    plugins: {
      vue: vuePlugin,
    },
    rules: {
      "vue/no-unused-vars": "warn",
    },
  },
];