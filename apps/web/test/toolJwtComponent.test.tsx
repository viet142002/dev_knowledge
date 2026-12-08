import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../src/layout/Toast";
import { encodeBase64 } from "../src/modules/tools/encoding";
import JwtDecoderTool from "../src/modules/tools/jwt-decoder/Tool";
import { toolBySlug } from "../src/modules/tools/registry";

const token = (payload: object) => `${encodeBase64('{"alg":"HS256"}', true)}.${encodeBase64(JSON.stringify(payload), true)}.sig`;

describe("JWT Decoder tool", () => {
  const setup = () =>
    render(
      <ToastProvider>
        <JwtDecoderTool />
      </ToastProvider>,
    );
  const box = (name: string) => screen.getByRole<HTMLTextAreaElement>("textbox", { name });
  const alert = () => screen.getByRole("alert").textContent;
  const type = (value: string) => fireEvent.change(box("Token"), { target: { value } });

  it("is registered and loads this component", async () => {
    const entry = toolBySlug("jwt-decoder")!;
    expect(entry).toMatchObject({ id: "jwt-decoder", name: "JWT Decoder", group: "token", status: "available" });
    expect(entry.keywords).toEqual(["jwt", "token", "bearer", "claims", "decode"]);
    expect((await entry.load()).default).toBe(JwtDecoderTool);
  });
  it("shows header, payload and claim times", () => {
    setup();
    type(token({ exp: 4_000_000_000 }));
    expect(box("Header").value).toBe('{\n  "alg": "HS256"\n}');
    expect(box("Payload").value).toBe('{\n  "exp": 4000000000\n}');
    const cells = screen.getAllByRole("cell").map((cell) => cell.textContent);
    expect(cells.slice(0, 2)).toEqual(["exp", "2096-10-02T07:06:40.000Z"]);
    expect(cells[2]).toMatch(/^in \d+ years$/);
    expect(alert()).toBe("");
    expect(screen.getByText("Signature is not verified")).toBeTruthy();
  });
  it.each([
    [{ exp: 1 }, "This token has expired"],
    [{ nbf: 4_000_000_000 }, "This token is not valid yet"],
  ])("warns for %j", (payload, warning) => {
    setup();
    type(token(payload));
    expect(alert()).toBe(warning);
  });
  it.each([
    [{ exp: "1" }, "exp"],
    [{ exp: 1e300 }, "exp"],
    [{ exp: -1e300 }, "exp"],
    [{ nbf: null, exp: 4_000_000_000 }, "nbf"],
  ])("says that %j was not checked", (payload, name) => {
    setup();
    type(token(payload));
    const warning = `${name} is not a readable time, so expiry was not checked`;
    expect(alert()).toBe(warning);
    expect(screen.getAllByText(warning)).toHaveLength(2);
    expect(screen.queryByText("No expiry claim")).toBeNull();
  });
  it("warns when the token expires while the page is open", () => {
    vi.useFakeTimers({ now: 0 });
    try {
      setup();
      type(token({ exp: 45 }));
      expect(alert()).toBe("");
      expect(screen.getByText("in 45 seconds")).toBeTruthy();
      act(() => vi.advanceTimersByTime(30_000));
      expect(screen.getByText("in 15 seconds")).toBeTruthy();
      act(() => vi.advanceTimersByTime(30_000));
      expect(alert()).toBe("This token has expired");
    } finally {
      vi.useRealTimers();
    }
  });
  it("shows a warning above the panes, with one live alert", () => {
    setup();
    type(token({ exp: 1 }));
    const [above] = screen.getAllByText("This token has expired");
    expect(above!.compareDocumentPosition(box("Token")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(above!.closest('[role="alert"]')).toBeNull();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
  it("says neutrally that there is no expiry claim", () => {
    setup();
    type(token({ sub: "1" }));
    expect(screen.getByText("No expiry claim").getAttribute("role")).toBe("status");
    expect(alert()).toBe("");
  });
  it("shows a decoding error and no output", () => {
    setup();
    type("a.b");
    expect(alert()).toBe("A JWT has three parts separated by dots");
    expect(box("Payload").value).toBe("");
    expect(screen.queryByRole("table")).toBeNull();
  });
  it.each(["", " \n "])("shows nothing for empty input %j", (value) => {
    setup();
    type(value);
    expect([alert(), box("Header").value, box("Payload").value]).toEqual(["", "", ""]);
    expect(screen.getByText("Signature is not verified")).toBeTruthy();
  });
  it("clears the token", () => {
    setup();
    type(token({}));
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(box("Token").value).toBe("");
  });
});
