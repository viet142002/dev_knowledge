import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { slashItems } from "../src/modules/admin/editor/slash";
import { article, json, mockApi } from "./api";
import { markdownText, tiptap, typeMarkdown } from "./markdownEditor";
import { renderAt } from "./render";

const open = async (content = "") => {
  mockApi({ "GET /categories": json([]), "GET /tags": json([]), "GET /admin/knowledge/k1": json(article({}, { contentMarkdown: content })) });
  renderAt("/admin/knowledge/k1");
  await screen.findByRole("heading", { level: 1, name: "Edit article" });
};

describe("editor không toolbar", () => {
  it("không có nút định dạng hay chế độ xem", async () => {
    await open("Body");
    expect(screen.queryByRole("toolbar")).toBeNull();
    for (const name of ["Bold", "Edit", "Split", "Preview"]) expect(screen.queryByRole("button", { name })).toBeNull();
  });
  it("hiện nội dung như bài viết: dùng cùng .markdown", async () => {
    await open("# Title\n\n**bold** and `code`\n\n- [x] done");
    const box = screen.getByRole("textbox", { name: "Content (Markdown)" });
    expect(box.classList.contains("markdown")).toBe(true);
    expect(box.querySelector("h1")?.textContent).toBe("Title");
    expect(box.querySelector("strong")?.textContent).toBe("bold");
    expect(box.querySelector("ul[data-type=taskList] li[data-checked=true]")).not.toBeNull();
  });
  it("bảng, ảnh và khối code giữ nguyên khi đọc rồi ghi lại", async () => {
    const text = "| A | B |\n| --- | --- |\n| 1 | 2 |\n\n![img](https://example.com/a.png)\n\n```typescript\nconst a = 1;\n```";
    await open(text);
    const out = markdownText();
    expect(out).toContain("| A   | B   |");
    expect(out).toContain("![img](https://example.com/a.png)");
    expect(out).toContain("```typescript\nconst a = 1;\n```");
  });
});

describe("menu /", () => {
  it("gõ / mở danh sách; chọn một mục đổi khối và xoá dấu /", async () => {
    await open();
    typeMarkdown("");
    act(() => {
      tiptap().commands.focus();
      tiptap().commands.insertContent("/");
    });
    const list = await screen.findByRole("listbox", { name: "Formats and blocks" });
    const names = [...list.querySelectorAll("[role=option]")].map((o) => o.getAttribute("aria-label"));
    expect(names.slice(0, 5)).toEqual(["Bold", "Italic", "Text", "Heading 1", "Heading 2"]);
    fireEvent.mouseDown(screen.getByRole("option", { name: "Heading 2" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(tiptap().getJSON().content?.[0]).toMatchObject({ type: "heading", attrs: { level: 2 } });
    expect(tiptap().getText().trim()).toBe("");
  });
  it("lọc theo chữ gõ sau /", () => {
    expect(slashItems("").map((i) => i.title)).toContain("Table");
    expect(slashItems("h1").map((i) => i.title)).toEqual(["Heading 1"]);
    expect(slashItems("zzzz")).toEqual([]);
  });
  it("không mở trong khối code", async () => {
    await open();
    act(() => {
      tiptap().chain().focus().setCodeBlock().insertContent("/").run();
    });
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});

describe("dán Markdown", () => {
  const paste = async (data: Record<string, string>, content = "", at: number | "end" = "end") => {
    await open(content);
    act(() => void tiptap().commands.focus(at));
    fireEvent.paste(screen.getByRole("textbox", { name: "Content (Markdown)" }), {
      clipboardData: { getData: (type: string) => data[type] ?? "", files: [] },
    });
  };
  const text = "## Title\n\n- **one**\n- [two](https://a.b)\n\n```typescript\nconst a = 1;\n```";

  it("thành khối, không phải chữ thô", async () => {
    await paste({ "text/plain": text });
    expect(markdownText()).toBe(text);
    expect(tiptap().getJSON().content?.[0]).toMatchObject({ type: "heading" });
  });
  it("chép từ VS Code (kèm HTML) cũng được parse", async () => {
    await paste({ "text/plain": text, "text/html": "<div><span>## Title</span></div>", "vscode-editor-data": '{"mode":"markdown"}' });
    expect(markdownText()).toBe(text);
  });
  it("chữ thường giữ nguyên các dòng", async () => {
    await paste({ "text/plain": "line one\nline two" });
    expect(tiptap().getText()).toBe("line one\n\nline two");
  });
  it("trong khối code giữ chữ thô", async () => {
    await paste({ "text/plain": "# comment" }, "```bash\nls\n```", 3);
    expect(markdownText()).toBe("```bash\nls# comment\n```");
  });
});

describe("/link", () => {
  it("chèn chữ đã chọn sẵn rồi hỏi URL", async () => {
    await open();
    act(() => {
      tiptap().commands.focus();
      tiptap().commands.insertContent("/link");
    });
    fireEvent.mouseDown(await screen.findByRole("option", { name: "Link" }));
    const input = await screen.findByRole("textbox", { name: "Link URL", hidden: true });
    fireEvent.change(input, { target: { value: "example.com" } });
    fireEvent.submit(input.closest("form")!);
    await waitFor(() => expect(markdownText()).toBe("[link](https://example.com)"));
  });
});

describe("liên kết", () => {
  const select = async (text: string) => {
    await open(text);
    act(() => {
      tiptap().commands.focus();
      tiptap().commands.setTextSelection({ from: 1, to: 6 });
    });
  };
  it("chọn chữ rồi nhập URL trong thanh chọn", async () => {
    await select("hello world");
    fireEvent.mouseDown(await screen.findByRole("button", { name: "Link", hidden: true }));
    const input = await screen.findByRole("textbox", { name: "Link URL", hidden: true });
    fireEvent.change(input, { target: { value: "example.com" } });
    fireEvent.submit(input.closest("form")!);
    await waitFor(() => expect(markdownText()).toBe("[hello](https://example.com) world"));
  });
  it("URL nguy hiểm bị từ chối", async () => {
    await select("hello world");
    fireEvent.mouseDown(await screen.findByRole("button", { name: "Link", hidden: true }));
    const input = await screen.findByRole("textbox", { name: "Link URL", hidden: true });
    fireEvent.change(input, { target: { value: "javascript:alert(1)" } });
    fireEvent.submit(input.closest("form")!);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(markdownText()).toBe("hello world");
  });
  it("Remove bỏ liên kết", async () => {
    await select("[hello](https://a.b) world");
    fireEvent.mouseDown(await screen.findByRole("button", { name: "Link", hidden: true }));
    fireEvent.click(await screen.findByRole("button", { name: "Remove", hidden: true }));
    expect(markdownText()).toBe("hello world");
  });
});

describe("khối code", () => {
  it("có chọn ngôn ngữ thay vì danh sách trong menu /", async () => {
    await open("```java\nint a;\n```");
    const picker = screen.getByRole("combobox", { name: "Code language" }) as HTMLSelectElement;
    expect(picker.value).toBe("java");
    fireEvent.change(picker, { target: { value: "python" } });
    expect(markdownText()).toBe("```python\nint a;\n```");
    fireEvent.change(picker, { target: { value: "" } });
    expect(markdownText()).toBe("```\nint a;\n```");
  });
  it("tô màu code bằng cùng bộ highlight với bài viết", async () => {
    await open("```typescript\nconst a = 1;\n```");
    await waitFor(() => expect(document.querySelector(".markdown-editor pre span[style*=--shiki-light]")).not.toBeNull());
    expect(markdownText()).toBe("```typescript\nconst a = 1;\n```");
  });
});
