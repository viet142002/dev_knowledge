import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../src/api/httpClient";
import { ErrorNotice } from "../src/api/ErrorNotice";

describe("ErrorNotice", () => {
  it("401 có link đăng nhập mở tab mới", () => {
    render(<ErrorNotice error={new ApiError(401, "unauthorized", "x")} />);
    const link = screen.getByRole("link", { name: "Sign in again" });
    expect([link.getAttribute("href"), link.getAttribute("target")]).toEqual(["/api/v1/auth/github", "_blank"]);
  });
  it.each([
    [new ApiError(0, "network", "x"), /Could not reach the server/],
    [new ApiError(0, "timeout", "x"), /took too long.*reload/s],
    [new ApiError(409, "conflict", "x"), /changed somewhere else/],
    [new ApiError(500, "internal", "x"), /Something went wrong/],
    [new ApiError(409, "category_in_use", "Category still has items"), /Category still has items/],
  ])("%o", (value, text) => {
    render(<ErrorNotice error={value} />);
    expect(screen.getByRole("alert").textContent).toMatch(text);
  });
  it("có nút thử lại khi được truyền onRetry", () => {
    const onRetry = vi.fn();
    render(<ErrorNotice error={new ApiError(0, "network", "x")} onRetry={onRetry} />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
