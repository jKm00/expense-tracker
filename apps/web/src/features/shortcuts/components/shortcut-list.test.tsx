// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { ShortcutList } from "./shortcut-list";

const run = vi.fn();
vi.mock("./use-run-shortcut", () => ({
  useRunShortcut: () => ({ run, isPending: false }),
}));
vi.mock("./delete-shortcut.dialog", () => ({
  DeleteShortcutDialog: () => null,
}));
vi.mock("./run-shortcut.dialog", () => ({
  RunShortcutDialog: () => <div role="dialog" />,
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => (
    <a href={to} onClick={(event) => event.preventDefault()}>
      {children}
    </a>
  ),
}));

const shortcut = {
  id: "coffee",
  userId: "user",
  name: "Coffee",
  type: "expense" as const,
  store: null,
  price: "35.00",
  position: 0,
  showOnHome: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
  products: [{ id: "product", name: "Latte" }],
};

afterEach(() => {
  cleanup();
  run.mockClear();
});

it("only runs a shortcut from the dedicated desktop Run button", () => {
  render(<ShortcutList items={[shortcut]} />);
  const details = screen.getByRole("link", { name: /Coffee/ });
  expect(details.getAttribute("href")).toBe("/dashboard/shortcuts/$id");
  fireEvent.click(details);
  expect(run).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Run Coffee" }));
  expect(run).toHaveBeenCalledWith(shortcut, {
    productId: "product",
    price: "35.00",
  });
});

it("asks for a missing price before logging a transaction", () => {
  render(<ShortcutList items={[{ ...shortcut, price: null }]} />);
  fireEvent.click(screen.getByRole("button", { name: "Run Coffee" }));
  expect(screen.getByRole("dialog")).toBeTruthy();
  expect(run).not.toHaveBeenCalled();
});
