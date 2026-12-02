import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderAt } from "./render";

describe("trang giới thiệu", () => {
  it("có h1, title, lối vào thư viện; không có menu ứng dụng, không gọi API, không quảng cáo tool", async () => {
    renderAt("/about");
    expect(await screen.findByRole("heading", { level: 1, name: "A developer's knowledge, easy to find again" })).toBeTruthy();
    expect(document.title).toBe("About · DevSpace");
    const links = screen.getAllByRole("link", { name: "Browse knowledge" });
    expect(links.every((a) => a.getAttribute("href") === "/knowledge")).toBe(true);
    expect(screen.getByRole("link", { name: "Skip to content" }).getAttribute("href")).toBe("#content");
    expect(screen.getByRole("main").id).toBe("content");
    expect(screen.queryByRole("navigation", { name: "Main" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/developer tools/i);
    expect(fetch).not.toHaveBeenCalled();
  });
});
