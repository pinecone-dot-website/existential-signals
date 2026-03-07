import js from "@eslint/js";
import globals from "globals";
import { defineConfig } from "eslint/config";

export default defineConfig([
    { ignores: ["dist/**", "node_modules/**", "client/**"] },
    {
        files: ["src/**/*.js"],
        plugins: { js },
        extends: ["js/recommended"],
        languageOptions: { globals: { ...globals.node } },
    },
]);
