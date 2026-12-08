import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { describe, expect, it } from "vitest";
import { ToastProvider } from "../src/layout/Toast";
import Base64Tool from "../src/modules/tools/base64/Tool";
import CaseConverterTool from "../src/modules/tools/case-converter/Tool";
import UrlCodecTool from "../src/modules/tools/url-codec/Tool";

describe.each<[string, ComponentType]>([
  ["Base64", Base64Tool],
  ["URL codec", UrlCodecTool],
  ["Case Converter", CaseConverterTool],
])("%s input limit", (_, Tool) => {
  it("converts up to 5,000,000 characters and refuses more", () => {
    render(
      <ToastProvider>
        <Tool />
      </ToastProvider>,
    );
    const type = (length: number) =>
      fireEvent.change(screen.getByRole("textbox", { name: "Text" }), { target: { value: "a".repeat(length) } });
    const result = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Result" }).value;
    type(5_000_000);
    expect(result()).not.toBe("");
    expect(screen.getByRole("alert").textContent).toBe("");
    type(5_000_001);
    expect(result()).toBe("");
    expect(screen.getByRole("alert").textContent).toBe("Input is too large (limit: 5,000,000 characters)");
  }, 60_000);
});
