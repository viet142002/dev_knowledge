import { describe, expect, it } from "vitest";
import { assertCategoryDeletable, assertValidParent, type Category } from "./category";

const c = (id: string, parentId: string | null = null): Category =>
  ({ id, name: id, slug: id, parentId, description: "", icon: null, sortOrder: 0 });
// a > b > c ; x > y
const tree = [c("a"), c("b", "a"), c("c", "b"), c("x"), c("y", "x")];
const check = (id: string, parent: string | null) => () => assertValidParent(tree, id, parent);

describe("assertValidParent", () => {
  it.each([["new", null], ["new", "b"], ["y", "b"], ["x", "a"], ["b", null]] as const)(
    "cho phép %s dưới %s", (id, parent) => { expect(check(id, parent)).not.toThrow(); });
  it.each([["a", "a"], ["a", "c"], ["b", "c"]] as const)("chặn vòng: %s dưới %s", (id, parent) => {
    expect(check(id, parent)).toThrow(expect.objectContaining({ code: "category_cycle" }));
  });
  it.each([["new", "c"], ["x", "b"]] as const)("chặn quá 3 cấp: %s dưới %s", (id, parent) => {
    expect(check(id, parent)).toThrow(expect.objectContaining({ code: "category_depth" }));
  });
  it("từ chối parent không tồn tại", () => {
    expect(check("a", "nope")).toThrow(expect.objectContaining({ code: "validation" }));
  });
});

describe("assertCategoryDeletable", () => {
  const empty = { childCount: 0, itemCount: 0, draftCount: 0 };
  it("cho xóa category trống", () => { expect(() => assertCategoryDeletable(empty)).not.toThrow(); });
  it.each(["childCount", "itemCount", "draftCount"])("chặn khi %s > 0", (key) => {
    expect(() => assertCategoryDeletable({ ...empty, [key]: 1 }))
      .toThrow(expect.objectContaining({ code: "category_in_use" }));
  });
});
