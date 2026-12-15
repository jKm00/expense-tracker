// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { StoreList } from "./store-list";

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  Link: ({
    children,
    search,
  }: {
    children: ReactNode;
    search: { store: string };
  }) => <a href={`?store=${search.store}`}>{children}</a>,
}));
vi.mock("../stores.mutations", () => ({ storeMutations: {} }));
vi.mock("./merge-stores.dialog", () => ({ MergeStoresDialog: () => null }));

afterEach(cleanup);

it("keeps store links separate from the merge selection", () => {
  const stores = ["Kiwi", "KIWI"].map((name) => ({
    name,
    visitCount: 1,
    aliases: [],
    lastVisitedAt: null,
  }));
  render(<StoreList wide stores={stores} />);
  const link = screen.getByRole("link", { name: /^Kiwi/ });
  link.addEventListener("click", (event) => event.preventDefault());
  fireEvent.click(link);
  const boxes = screen.getAllByRole("checkbox");
  fireEvent.click(boxes[1]);
  expect(
    screen.getByRole("button", { name: "Select stores to merge" }),
  ).toHaveProperty("disabled", true);
  fireEvent.click(boxes[0]);
  expect(screen.getByRole("button", { name: "Merge 2" })).toHaveProperty(
    "disabled",
    false,
  );
});
