import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../src/layout/Toast";
import { toolBySlug } from "../src/modules/tools/registry";
import TimestampTool from "../src/modules/tools/timestamp/Tool";

describe("Timestamp Converter tool", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const setup = () =>
    render(
      <ToastProvider>
        <TimestampTool />
      </ToastProvider>,
    );
  const control = <T extends HTMLElement = HTMLInputElement>(role: string, name: string) => screen.getByRole<T>(role, { name });
  const stamp = () => control("textbox", "Timestamp");
  const date = () => control("textbox", "Date and time");
  const unit = () => control<HTMLSelectElement>("combobox", "Unit");
  const zone = () => control<HTMLSelectElement>("combobox", "Time zone");
  const asDate = () => control<HTMLTextAreaElement>("textbox", "As date").value;
  const asEpoch = () => control<HTMLTextAreaElement>("textbox", "As epoch").value;
  const type = (element: HTMLElement, value: string) => fireEvent.change(element, { target: { value } });
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const alert = () => screen.getByRole("alert").textContent;

  it("is registered and loads this component", async () => {
    const entry = toolBySlug("timestamp")!;
    expect(entry).toMatchObject({ id: "timestamp", name: "Timestamp Converter", group: "datetime", status: "available" });
    expect(entry.keywords).toEqual(["timestamp", "epoch", "unix", "date", "time", "timezone"]);
    expect((await entry.load()).default).toBe(TimestampTool);
  });
  it("starts quiet, in the browser's zone", () => {
    setup();
    expect(zone().value).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
    expect([asDate(), asEpoch(), alert()]).toEqual(["", "", ""]);
    expect(control<HTMLButtonElement>("button", "Copy").disabled).toBe(true);
  });
  it("converts both ways in the chosen zone", () => {
    setup();
    type(zone(), "Asia/Tokyo");
    type(stamp(), "1700000000");
    expect(asDate()).toBe("ISO 8601: 2023-11-14T22:13:20.000Z\nUTC: Tue, 14 Nov 2023 22:13:20 GMT\nAsia/Tokyo: 2023-11-15 07:13:20");
    type(date(), "2023-11-15 07:13:20");
    expect(asEpoch()).toBe("Seconds: 1700000000\nMilliseconds: 1700000000000");
    type(unit(), "ms");
    expect(asDate()).toContain("1970-01-20");
  });
  it("shows an error and no output for bad input", () => {
    setup();
    type(stamp(), "abc");
    expect([alert(), asDate()]).toEqual(["Timestamp: Not a number", ""]);
    type(stamp(), "");
    type(date(), "2023-02-30 00:00:00");
    expect([alert(), asEpoch()]).toEqual(["Date: Use YYYY-MM-DD HH:mm:ss", ""]);
  });
  it("names the field of each error", () => {
    setup();
    type(stamp(), "9000000000000000");
    type(date(), "0000-01-01 00:00:00");
    expect(alert()).toBe("Timestamp: Out of range · Date: Out of range");
  });
  it("fills both with the current time in the chosen unit", () => {
    vi.useFakeTimers({ now: 1700000000500 });
    setup();
    type(zone(), "UTC");
    click("Now");
    expect([stamp().value, date().value]).toEqual(["1700000000", "2023-11-14 22:13:20"]);
    type(unit(), "ms");
    click("Now");
    expect(stamp().value).toBe("1700000000500");
  });
  it("copies both results, then clears and resets", async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    setup();
    const local = zone().value;
    type(zone(), "Asia/Tokyo");
    type(unit(), "s");
    type(stamp(), "0");
    type(date(), "1970-01-01 09:00:00");
    click("Copy");
    expect(writeText).toHaveBeenCalledWith(`${asDate()}\n\n${asEpoch()}`);
    await screen.findByText("Copied");
    click("Clear");
    expect([stamp().value, date().value, zone().value]).toEqual(["", "", "Asia/Tokyo"]);
    click("Reset");
    expect([unit().value, zone().value]).toEqual(["auto", local]);
  });
});
