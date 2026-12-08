import { describe, expect, it } from "vitest";
import { HASH_ALGORITHMS, hashText } from "../src/modules/tools/hash-generator/logic";

describe("hash", () => {
  it("matches known digests", async () => {
    expect(await hashText("abc", "SHA-256")).toEqual({
      hex: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      base64: "ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=",
    });
    expect((await hashText("abc", "SHA-1")).hex).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
    expect((await hashText("", "SHA-256")).hex).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  });
  it("gives the longer digests their full length", async () => {
    expect((await hashText("abc", "SHA-384")).hex).toHaveLength(96);
    expect((await hashText("abc", "SHA-512")).hex).toHaveLength(128);
  });
  it("hashes the UTF-8 bytes", async () => {
    expect((await hashText("é", "SHA-256")).hex).toBe("4a99557e4033c3539de2eb65472017cad5f9557f7a0625a09f1c3f6e2ba69c4c");
  });
  it("offers no MD5", () => {
    expect(HASH_ALGORITHMS).toEqual(["SHA-1", "SHA-256", "SHA-384", "SHA-512"]);
  });
});
