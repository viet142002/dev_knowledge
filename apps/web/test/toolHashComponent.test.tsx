import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../src/layout/Toast";
import HashGeneratorTool from "../src/modules/tools/hash-generator/Tool";
import { toolBySlug } from "../src/modules/tools/registry";

const SHA256 = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

describe("Hash Generator tool", () => {
  const setup = () =>
    render(
      <ToastProvider>
        <HashGeneratorTool />
      </ToastProvider>,
    );
  const text = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Text" });
  const result = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Hash" });
  const algorithm = () => screen.getByRole<HTMLSelectElement>("combobox", { name: "Algorithm" });
  const alert = () => screen.getByRole("alert").textContent;
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const type = (value: string) => fireEvent.change(text(), { target: { value } });
  const pick = (value: string) => fireEvent.change(algorithm(), { target: { value } });
  const shows = (value: string) => waitFor(() => expect(result().value).toBe(value));

  it("is registered and loads this component", async () => {
    const entry = toolBySlug("hash-generator")!;
    expect(entry).toMatchObject({ id: "hash-generator", name: "Hash Generator", group: "token", status: "available" });
    expect(entry.keywords).toEqual(["hash", "sha", "sha256", "digest", "checksum"]);
    expect((await entry.load()).default).toBe(HashGeneratorTool);
  });
  it("hashes as the user types, in hex or Base64", async () => {
    setup();
    expect([...algorithm().options].map((option) => option.value)).toEqual(["SHA-1", "SHA-256", "SHA-384", "SHA-512"]);
    expect(algorithm().value).toBe("SHA-256");
    type("abc");
    await shows(SHA256);
    click("Base64");
    expect(result().value).toBe("ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=");
    click("Hex");
    pick("SHA-1");
    await shows("a9993e364706816aba3e25717850c26c9cd0d89d");
  });
  it("shows nothing for empty input, and resets the options", async () => {
    setup();
    expect([result().value, alert()]).toEqual(["", ""]);
    pick("SHA-1");
    type("abc");
    click("Base64");
    click("Clear");
    expect([text().value, result().value, algorithm().value]).toEqual(["", "", "SHA-1"]);
    click("Reset");
    expect(algorithm().value).toBe("SHA-256");
    expect(screen.getByRole("button", { name: "Hex" }).getAttribute("aria-pressed")).toBe("true");
  });
  it("ignores a result that arrives after newer input", async () => {
    const pending: ((buffer: ArrayBuffer) => void)[] = [];
    vi.stubGlobal("crypto", { subtle: { digest: () => new Promise<ArrayBuffer>((resolve) => pending.push(resolve)) } });
    setup();
    type("a");
    type("ab");
    await act(async () => pending[1]!(new Uint8Array([2]).buffer));
    await act(async () => pending[0]!(new Uint8Array([1]).buffer));
    expect(result().value).toBe("02");
  });
  it("refuses text that is too large instead of hashing it", () => {
    const digest = vi.fn();
    vi.stubGlobal("crypto", { subtle: { digest } });
    setup();
    type("a".repeat(5_000_001));
    expect(alert()).toBe("Text is too large to hash (limit: 5,000,000 characters)");
    expect(result().value).toBe("");
    expect(digest).not.toHaveBeenCalled();
  });
  it("says so when the browser offers no crypto", async () => {
    vi.stubGlobal("crypto", {});
    setup();
    type("abc");
    await waitFor(() => expect(alert()).toBe("Hashing is not available here. Open the page over HTTPS."));
    expect(result().value).toBe("");
  });
});
