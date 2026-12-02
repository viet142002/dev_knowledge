import { describe, expect, it } from "vitest";
import { displayName } from "../src/ui";

describe("tên hiển thị", () => {
  it.each([["hook", "Hook"], ["typescript", "TypeScript"], ["csharp", "C#"], ["go", "Go"]])("%s -> %s", (value, name) => {
    expect(displayName(value)).toBe(name);
  });
});
