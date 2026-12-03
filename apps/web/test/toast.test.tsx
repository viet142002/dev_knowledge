import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider, useToast } from "../src/layout/Toast";

function Trigger() {
  const toast = useToast();
  return <button type="button" onClick={() => toast("Tag created")}>go</button>;
}
const text = () => screen.getByRole("status").textContent;
const click = () => fireEvent.click(screen.getByRole("button", { name: "go" }));
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe("toast", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    render(<ToastProvider><Trigger /></ToastProvider>);
  });
  afterEach(() => vi.useRealTimers());

  it("hiện trong role=status rồi tự ẩn sau 4 giây", () => {
    expect(text()).toBe("");
    click();
    expect(text()).toBe("Tag created");
    wait(3999);
    expect(text()).toBe("Tag created");
    wait(1);
    expect(text()).toBe("");
  });
  it("gọi lại thì tính lại từ đầu", () => {
    click();
    wait(3000);
    click();
    wait(3000);
    expect(text()).toBe("Tag created");
  });
});
