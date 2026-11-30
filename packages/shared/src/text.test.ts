import { describe, expect, it } from "vitest";
import { foldText, slugify } from "./text";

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
