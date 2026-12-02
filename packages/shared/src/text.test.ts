import { describe, expect, it } from "vitest";
import { foldText, normalizeText, slugify } from "./text";

describe("normalizeText", () => {
  it.each([
    ["useDebounce", "usedebounce use debounce"],
    ["HTMLParser", "htmlparser html parser"],
    ["React Hooks: useState()", "react hooks usestate use state"],
    ["Đường dẫn", "duong dan"],
    ["http2", "http2"],
    ["  ?! ", ""],
    ["", ""],
  ])("%j thành %j", (input, expected) => {
    expect(normalizeText(input)).toBe(expected);
  });
  it("cho cùng kết quả với NFD và NFC", () => {
    const title = "Quản Lý";
    expect(normalizeText(title.normalize("NFD"))).toBe(normalizeText(title.normalize("NFC")));
    expect(normalizeText(title.normalize("NFD"))).toBe("quan ly");
  });
});

describe("foldText", () => {
  it("bỏ dấu và đổi đ thành d", () => {
    expect(foldText("Đường Dẫn Tiếng Việt")).toBe("duong dan tieng viet");
  });
  it("cho cùng kết quả với NFC và NFD", () => {
    const title = "Quản lý trạng thái";
    expect(foldText(title.normalize("NFD"))).toBe(foldText(title.normalize("NFC")));
  });
});

describe("slugify", () => {
  it.each([
    ["React Hooks: useDebounce()", "react-hooks-usedebounce"],
    ["  Đóng gói --- dữ liệu  ", "dong-goi-du-lieu"],
    ["Quản lý".normalize("NFD"), "quan-ly"],
    ["###", ""],
    ["日本語", ""],
  ])("%j thành %j", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });
});
