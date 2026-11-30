import { act, fireEvent, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { setMedia } from "./matchMedia";
import { renderAt } from "./render";

const opener = () => screen.getByRole("button", { name: "Open navigation" });
const drawer = () => screen.queryByRole("dialog", { name: "Navigation" });
const open = async () => {
  const router = renderAt("/");
  await screen.findByRole("heading", { level: 1 });
  fireEvent.click(opener());
  return router;
};

it("mở bằng showModal, có đủ link", async () => {
  const showModal = vi.spyOn(HTMLDialogElement.prototype, "showModal");
  renderAt("/");
  await screen.findByRole("heading", { level: 1 });
  expect(drawer()).toBeNull();
  expect(opener().getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(opener());
  expect(showModal).toHaveBeenCalledTimes(1);
  expect(opener().getAttribute("aria-expanded")).toBe("true");
  expect(within(drawer()!).getAllByRole("link")).toHaveLength(5);
});
it("bấm link thì chuyển trang và đóng", async () => {
  const router = await open();
  await act(async () => { fireEvent.click(within(drawer()!).getByRole("link", { name: "Knowledge" })); });
  expect(router.state.location.pathname).toBe("/knowledge");
  expect(drawer()).toBeNull();
});
it("bấm link của trang đang xem cũng đóng", async () => {
  await open();
  fireEvent.click(within(drawer()!).getByRole("link", { name: "Home" }));
  expect(drawer()).toBeNull();
});
it("nút đóng", async () => {
  await open();
  fireEvent.click(within(drawer()!).getByRole("button", { name: "Close navigation" }));
  expect(drawer()).toBeNull();
});
it("đóng bằng Escape (sự kiện close của dialog) rồi mở lại được", async () => {
  await open();
  fireEvent(drawer()!, new Event("close"));
  expect(drawer()).toBeNull();
  fireEvent.click(opener());
  expect(drawer()).not.toBeNull();
});
it("rộng ra cỡ desktop thì đóng", async () => {
  await open();
  act(() => { setMedia("(min-width: 48rem)", true); });
  expect(drawer()).toBeNull();
});
