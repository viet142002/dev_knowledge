import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/dist", "**/.wrangler", "**/worker-configuration.d.ts", "apps/worker/migrations", ".superpowers", "graphify-out"] },
  js.configs.recommended,
  tseslint.configs.recommended,
);
