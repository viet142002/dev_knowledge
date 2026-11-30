import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(__dirname, path), "utf8");

// /assets/* skips the Worker, and a missing file there falls back to index.html.
it("_headers gắn cùng CSP với Worker cho /assets/*", () => {
  const policy = read("../../worker/src/http/security.ts").match(/"(default-src [^"]+)"/)?.[1];
  expect(policy).toBeTruthy();
  const lines = read("../public/_headers").split(/\r?\n/).filter((line) => line && !line.startsWith("#"));
  expect(lines).toEqual(["/assets/*", `  Content-Security-Policy: ${policy}`]);
});
