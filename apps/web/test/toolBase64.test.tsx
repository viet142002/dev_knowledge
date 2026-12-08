import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ToastProvider } from "../src/layout/Toast";
import Base64Tool from "../src/modules/tools/base64/Tool";
import { toolBySlug } from "../src/modules/tools/registry";

describe("Base64 tool", () => {
  const setup = () =>
    render(
      <ToastProvider>
        <Base64Tool />
      </ToastProvider>,
    );
  const text = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Text" });
  const result = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Result" });
  const pressed = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed");
  const urlSafe = () => screen.queryByRole<HTMLInputElement>("checkbox", { name: "URL-safe" });
  const alert = () => screen.getByRole("alert").textContent;
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const type = (value: string) => fireEvent.change(text(), { target: { value } });
  const pick = (value: string) => click(value === "encode" ? "Encode" : "Decode");

  it("is registered and loads this component", async () => {
    const entry = toolBySlug("base64")!;
    expect(entry).toMatchObject({ id: "base64", name: "Base64 Encode/Decode", group: "string", status: "available" });
    expect(entry.keywords).toEqual(["base64", "encode", "decode", "btoa", "atob"]);
    expect((await entry.load()).default).toBe(Base64Tool);
  });
  it("encodes, with a URL-safe option", () => {
    setup();
    type("??>>");
    expect(result().value).toBe("Pz8+Pg==");
    expect(urlSafe()!.closest("label")!.className).toContain("max-sm:min-h-11");
    fireEvent.click(urlSafe()!);
    expect(result().value).toBe("Pz8-Pg");
  });
  it("decodes, without the URL-safe option", () => {
    setup();
    pick("decode");
    expect(urlSafe()).toBeNull();
    type("Pz8-Pg");
    expect(result().value).toBe("??>>");
    expect(alert()).toBe("");
  });
  it("shows an error and no output for bad input", () => {
    setup();
    pick("decode");
    type("%%%");
    expect(alert()).toBe("Not valid Base64");
    expect(result().value).toBe("");
  });
  it.each(["encode", "decode"])("shows nothing for empty input in %s mode", (value) => {
    setup();
    pick(value);
    expect(result().value).toBe("");
    expect(alert()).toBe("");
  });
  it("clears the text but keeps the options, then resets them", () => {
    setup();
    type("??>>");
    fireEvent.click(urlSafe()!);
    click("Clear");
    expect([text().value, urlSafe()!.checked]).toEqual(["", true]);
    pick("decode");
    click("Reset");
    expect([text().value, pressed("Encode"), urlSafe()!.checked]).toEqual(["", "true", false]);
  });
});
