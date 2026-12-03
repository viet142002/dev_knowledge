import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/dist", "**/.wrangler", "**/worker-configuration.d.ts", "apps/worker/migrations", "apps/web/public/kit", ".superpowers", "graphify-out"] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ["apps/web/public/**/*.js"],
    languageOptions: {
      sourceType: "script",
      globals: { window: "readonly", document: "readonly", localStorage: "readonly", matchMedia: "readonly", fetch: "readonly", setTimeout: "readonly" },
    },
  },
);
