import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { describe, expect, it, vi } from "vitest";
import { routes } from "../src/routes";
import { json, mockApi, pageOf } from "./api";

// The palette chunk that no longer downloads (a deploy replaced it, or the network dropped).
vi.mock("../src/modules/search/CommandPalette", () => {
  throw new Error("Failed to fetch dynamically imported module");
});

const press = () =>
  act(() => void document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true })));

describe("command palette that cannot load", () => {
  it("pages stay on screen, an alert says so, and a later try is still possible", async () => {
    mockApi({ "GET /categories": json([]), "GET /tags": json([]), "GET /knowledge": json(pageOf([])) });
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/knowledge"] })} />);
    fireEvent.click(await screen.findByRole("button", { name: /^Filters/ }));
    const box = screen.getByRole("searchbox", { name: "Search articles" }) as HTMLInputElement;
    fireEvent.change(box, { target: { value: "unsaved words" } });
    press();
    expect((await screen.findByRole("alert")).textContent).toContain("Search could not be loaded");
    expect(screen.queryByText("Something went wrong")).toBeNull();
    expect((screen.getByRole("searchbox", { name: "Search articles" }) as HTMLInputElement).value).toBe("unsaved words");
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    press();
    expect(await screen.findByRole("alert")).toBeTruthy();
  });
});
