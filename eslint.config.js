import js from "@eslint/js";
import tsPlugin from "@typescript-eslint/eslint-plugin";
import tsParser from "@typescript-eslint/parser";
import globals from "globals";
import { defineConfig } from "eslint/config";

const unusedVarsConfig = {
    args: "none",
    argsIgnorePattern: "^_",
    caughtErrors: "none",
};

export default defineConfig([
    { ignores: ["dist/**", "dist-server/**", "node_modules/**", "client/**"] },
    {
        files: ["src/**/*.{js,ts}"],
        languageOptions: {
            parser: tsParser,
            parserOptions: { ecmaVersion: "latest", sourceType: "module" },
            globals: { ...globals.node },
        },
        plugins: { ts: tsPlugin },
        rules: {
            ...js.configs.recommended.rules,
            "no-unused-vars": "off",
            "no-empty": ["error", { allowEmptyCatch: true }],
            "ts/no-explicit-any": "warn",
            "ts/no-unused-vars": ["error", unusedVarsConfig],
        },
    },
]);
