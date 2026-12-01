import { PROGRAMMING_LANGUAGES } from "@devspace/shared";
import { describe, expect, it } from "vitest";
import { highlight, resolveLanguage } from "../src/modules/markdown/highlight";

describe("highlight", () => {
  it("nạp và tô được mọi ngôn ngữ trong danh sách", async () => {
    for (const language of PROGRAMMING_LANGUAGES) {
      const lines = await highlight('a = "b"\nc', language);
      expect(lines, language).toHaveLength(2);
      expect(lines.flat().map((t) => t.content).join(""), language).toBe('a = "b"c');
    }
  }, 60_000);
  // Highlighting runs on the main thread and a long line can freeze the tab for minutes.
  it("dòng quá dài giữ nguyên, không tô màu", async () => {
    const long = "const a = 1;".repeat(200);
    const lines = await highlight(`${long}\nconst b = 2;`, "typescript");
    expect(lines[0]).toHaveLength(1);
    expect(lines[0]![0]!.content).toBe(long);
    expect(lines[1]!.length).toBeGreaterThan(1);
  });
  it("khối quá lớn hiện text thường", async () => {
    const code = "const a = 1;\n".repeat(3000);
    const lines = await highlight(code, "typescript");
    expect(lines).toHaveLength(3001);
    expect(lines[0]).toEqual([{ content: "const a = 1;" }]);
    expect(lines.at(-1)).toEqual([]);
  });
  it("token mang màu của cả hai theme", async () => {
    const [line] = await highlight("const a = 1;", "typescript");
    expect(Object.keys(line![0]!.htmlStyle!)).toEqual(expect.arrayContaining(["--shiki-light", "--shiki-dark"]));
  });
  it.each([["ts", "typescript"], ["TSX", "tsx"], ["sh", "bash"], ["c#", "csharp"], ["yml", "yaml"], ["go", "go"]])(
    "%s là %s", (name, language) => expect(resolveLanguage(name)).toBe(language));
  it.each([null, "", "cobol", "constructor", "toString"])("%j không highlight", (name) =>
    expect(resolveLanguage(name)).toBeNull());
});
