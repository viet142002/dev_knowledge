import { afterEach, describe, expect, it, vi } from "vitest";
import { describeInstant, formatInZone, parseDateTime, parseEpoch, timeZones } from "../src/modules/tools/timestamp/logic";

const AT = 1700000000000;
const ok = (value: number) => ({ ok: true, value });
const no = (error: string) => ({ ok: false, error });

describe("timestamp", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reads seconds and milliseconds", () => {
    expect(parseEpoch("1700000000", "auto")).toEqual(ok(AT));
    expect(parseEpoch("1700000000000", "auto")).toEqual(ok(AT));
    expect(parseEpoch("1700000000", "ms")).toEqual(ok(1700000000));
    expect(parseEpoch(" +1700000000.123 ", "s")).toEqual(ok(AT + 123));
    expect(parseEpoch("100000000000", "auto")).toEqual(ok(1e11));
    expect(parseEpoch("99999999999", "auto")).toEqual(ok(99999999999000));
  });
  it("reads negative epochs", () => {
    expect(parseEpoch("-86400", "auto")).toEqual(ok(-86400000));
    expect(parseEpoch("-100000000000", "auto")).toEqual(ok(-1e11));
    expect(formatInZone(-1, "UTC")).toBe("1969-12-31 23:59:59");
  });
  it("rejects what is not plain digits, and what is out of range", () => {
    for (const input of ["  17e8 ", "abc", "0x10", "Infinity", "1_000", "1.", ".5"])
      expect(parseEpoch(input, "s")).toEqual(no("Not a number"));
    expect(parseEpoch("", "auto")).toEqual(no("Enter a timestamp"));
    expect(parseEpoch("   ", "auto")).toEqual(no("Enter a timestamp"));
    expect(parseEpoch("9000000000000000", "ms")).toEqual(no("Out of range"));
    expect(parseEpoch("-9000000000000000", "auto")).toEqual(no("Out of range"));
    expect(parseEpoch("9".repeat(400), "s")).toEqual(no("Out of range"));
  });
  it("takes the whole of years 0001 to 9999", () => {
    expect(parseEpoch("253402300799", "s")).toEqual(ok(253402300799000));
    expect(parseEpoch("-62135596800", "auto")).toEqual(ok(-62135596800000));
    expect(parseEpoch("253402300800", "s")).toEqual(no("Out of range"));
    expect(parseEpoch("-62135596801", "s")).toEqual(no("Out of range"));
  });
  it("writes the edge days in a zone, or says the zone's year is out of range", () => {
    const first = Date.parse("0001-01-01T00:00:00Z");
    const last = Date.parse("9999-12-31T23:59:59Z");
    expect(formatInZone(first, "Asia/Tokyo")).toBe("0001-01-01 09:18:59");
    expect(formatInZone(last, "America/New_York")).toBe("9999-12-31 18:59:59");
    expect(describeInstant(first, "America/New_York")).toMatchObject({ iso: "0001-01-01T00:00:00.000Z", zoned: "Out of range" });
    expect(describeInstant(last, "Asia/Tokyo")).toMatchObject({ iso: "9999-12-31T23:59:59.000Z", zoned: "Out of range" });
  });
  it("reads the edge days in a zone", () => {
    const at = (iso: string) => ok(Date.parse(iso));
    expect(parseDateTime("0001-01-01 12:00:00", "Asia/Tokyo")).toEqual(at("0001-01-01T02:41:01Z"));
    expect(parseDateTime("0001-01-01 00:00:00", "Asia/Tokyo")).toEqual(no("Out of range"));
    expect(parseDateTime("0001-01-01 00:00:00", "America/New_York")).toEqual(at("0001-01-01T04:56:02Z"));
    expect(parseDateTime("9999-12-31 23:59:59", "Asia/Tokyo")).toEqual(at("9999-12-31T14:59:59Z"));
    expect(parseDateTime("9999-12-31 18:59:59", "America/New_York")).toEqual(at("9999-12-31T23:59:59Z"));
    expect(parseDateTime("9999-12-31 23:59:59", "America/New_York")).toEqual(no("Out of range"));
  });
  it("describes an instant in a zone", () => {
    expect(describeInstant(AT, "Asia/Ho_Chi_Minh")).toEqual({
      iso: "2023-11-14T22:13:20.000Z",
      utc: "Tue, 14 Nov 2023 22:13:20 GMT",
      zoned: "2023-11-15 05:13:20",
    });
  });
  it("reads a date and time in a zone", () => {
    expect(parseDateTime("2023-11-15 05:13:20", "Asia/Ho_Chi_Minh")).toEqual(ok(AT));
    expect(parseDateTime(" 2024-02-29 00:00:00 ", "UTC")).toEqual(ok(Date.UTC(2024, 1, 29)));
    expect(parseDateTime("2023-03-12 03:30:00", "America/New_York")).toEqual(ok(Date.UTC(2023, 2, 12, 7, 30)));
    // 02:30 does not exist that night.
    expect(parseDateTime("2023-03-12 02:30:00", "America/New_York")).toEqual(ok(Date.UTC(2023, 2, 12, 6, 30)));
  });
  it("rejects impossible or badly written dates", () => {
    for (const input of ["2023-13-40 99:00:00", "2023-02-30 00:00:00", "2023-02-29 00:00:00", "2023-01-01 24:00:00", "2023-01-01", ""])
      expect(parseDateTime(input, "UTC")).toEqual(no("Use YYYY-MM-DD HH:mm:ss"));
    expect(parseDateTime("0000-01-01 00:00:00", "UTC")).toEqual(no("Out of range"));
  });
  it("offers UTC and the local zone, also without Intl.supportedValuesOf", () => {
    const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(timeZones()).toEqual(expect.arrayContaining(["UTC", local, "Asia/Tokyo"]));
    expect(new Set(timeZones()).size).toBe(timeZones().length);
    vi.stubGlobal("Intl", { DateTimeFormat: Intl.DateTimeFormat });
    expect(timeZones()).toEqual([...new Set(["UTC", local])]);
  });
});
