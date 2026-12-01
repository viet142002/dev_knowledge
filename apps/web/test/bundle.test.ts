import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

// Reads the build output, so it needs `npm run build` first (`npm test` does that).
it("bản build web không kéo theo Zod (Zod thử eval, vi phạm CSP)", () => {
  const assets = resolve(__dirname, "../dist/assets");
  const scripts = readdirSync(assets).filter((name) => name.endsWith(".js"));
  expect(scripts.length).toBeGreaterThan(0);
  expect(scripts.filter((name) => readFileSync(resolve(assets, name), "utf8").includes("ZodObject"))).toEqual([]);
});
