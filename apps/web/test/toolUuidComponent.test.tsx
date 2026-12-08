import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../src/layout/Toast";
import { toolBySlug } from "../src/modules/tools/registry";
import UuidGeneratorTool from "../src/modules/tools/uuid-generator/Tool";

describe("UUID Generator tool", () => {
  const setup = () =>
    render(
      <ToastProvider>
        <UuidGeneratorTool />
      </ToastProvider>,
    );
  const count = () => screen.getByRole<HTMLInputElement>("spinbutton", { name: "Count" });
  const result = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "UUIDs" });
  const box = (name: string) => screen.getByRole<HTMLInputElement>("checkbox", { name });
  const lines = () => result().value.split("\n");
  const alert = () => screen.getByRole("alert").textContent;
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const type = (value: string) => fireEvent.change(count(), { target: { value } });

  it("is registered and loads this component", async () => {
    const entry = toolBySlug("uuid-generator")!;
    expect(entry).toMatchObject({ id: "uuid-generator", name: "UUID Generator", group: "generators", status: "available" });
    expect(entry.keywords).toEqual(["uuid", "guid", "random", "id", "v4"]);
    expect((await entry.load()).default).toBe(UuidGeneratorTool);
  });
  it("starts with one, makes the asked number, and regenerates", () => {
    setup();
    expect(lines()).toHaveLength(1);
    type("3");
    expect(lines()).toHaveLength(3);
    const before = result().value;
    click("Regenerate");
    expect(result().value).not.toBe(before);
    expect(lines()).toHaveLength(3);
    type("500");
    expect(lines()).toHaveLength(100);
    fireEvent.blur(count());
    expect(count().value).toBe("100");
  });
  it("announces each new batch, even one of the same size", () => {
    setup();
    const status = screen.getAllByRole("status")[0]!; // the other one is the toast
    expect(status.textContent).toBe("1 UUID generated");
    type("3");
    expect(status.textContent).toBe("3 UUIDs generated");
    const announced = status.firstElementChild;
    fireEvent.click(box("Uppercase"));
    expect(status.firstElementChild).toBe(announced);
    click("Regenerate");
    expect(status.firstElementChild).not.toBe(announced);
    expect(status.textContent).toBe("3 UUIDs generated");
    click("Clear");
    expect(status.textContent).toBe("");
  });
  it("formats the same values when an option changes", () => {
    setup();
    const before = result().value;
    for (const name of ["Uppercase", "No dashes"]) expect(box(name).closest("label")!.className).toContain("max-sm:min-h-11");
    fireEvent.click(box("Uppercase"));
    expect(result().value).toBe(before.toUpperCase());
    fireEvent.click(box("No dashes"));
    expect(result().value).toBe(before.toUpperCase().replaceAll("-", ""));
  });
  it("copies all the lines shown", async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    setup();
    type("2");
    fireEvent.click(box("Uppercase"));
    click("Copy");
    expect(writeText).toHaveBeenCalledWith(result().value);
    await screen.findByText("Copied");
  });
  it("clears the output, and resets to one", () => {
    setup();
    type("5");
    fireEvent.click(box("Uppercase"));
    click("Clear");
    expect(result().value).toBe("");
    expect(alert()).toBe("");
    click("Reset");
    expect([count().value, box("Uppercase").checked, lines().length]).toEqual(["1", false, 1]);
  });
  it("says so when the browser offers no crypto", () => {
    vi.stubGlobal("crypto", {});
    setup();
    expect(alert()).toBe("Random UUIDs are not available here. Open the page over HTTPS.");
    expect(result().value).toBe("");
  });
});
