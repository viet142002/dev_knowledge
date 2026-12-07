import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ToastProvider } from "../src/layout/Toast";
import { toolBySlug } from "../src/modules/tools/registry";
import UrlCodecTool from "../src/modules/tools/url-codec/Tool";

describe("URL Encode/Decode tool", () => {
  const setup = () =>
    render(
      <ToastProvider>
        <UrlCodecTool />
      </ToastProvider>,
    );
  const text = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Text" });
  const result = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Result" });
  const mode = () => screen.getByRole<HTMLSelectElement>("combobox", { name: "Mode" });
  const alert = () => screen.getByRole("alert").textContent;
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const type = (value: string) => fireEvent.change(text(), { target: { value } });
  const pick = (value: string) => fireEvent.change(mode(), { target: { value } });

  it("is registered and loads this component", async () => {
    const entry = toolBySlug("url-codec")!;
    expect(entry).toMatchObject({ id: "url-codec", name: "URL Encode/Decode", group: "string", status: "available" });
    expect(entry.keywords).toEqual(["url", "uri", "percent", "encode", "decode", "query"]);
    expect((await entry.load()).default).toBe(UrlCodecTool);
  });
  it("encodes and decodes in the chosen mode", () => {
    setup();
    type("a b/c");
    expect(result().value).toBe("a%20b%2Fc");
    pick("full");
    expect(result().value).toBe("a%20b/c");
    click("Decode");
    type("a%20b%26c");
    expect(result().value).toBe("a b%26c");
    expect(screen.getByRole("button", { name: "Decode" }).getAttribute("aria-pressed")).toBe("true");
  });
  it("shows an error and no output for bad input", () => {
    setup();
    click("Decode");
    type("%E0%A4%A");
    expect(alert()).toBe("Malformed % sequence");
    expect(result().value).toBe("");
  });
  it.each(["Encode", "Decode"])("shows nothing for empty input when set to %s", (name) => {
    setup();
    click(name);
    expect(result().value).toBe("");
    expect(alert()).toBe("");
  });
  it("clears the text but keeps the options, then resets them", () => {
    setup();
    pick("full");
    click("Decode");
    type("x");
    click("Clear");
    expect([text().value, mode().value]).toEqual(["", "full"]);
    click("Reset");
    expect(mode().value).toBe("component");
    expect(screen.getByRole("button", { name: "Encode" }).getAttribute("aria-pressed")).toBe("true");
  });
});
