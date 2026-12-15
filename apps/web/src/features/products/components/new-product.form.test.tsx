// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { NewProductForm } from "./new-product.form";
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@tanstack/react-query", () => ({
  useSuspenseQuery: () => ({
    data: [
      null,
      [
        { id: "1", name: "Grocery" },
        { id: "2", name: "Coffee" },
      ],
    ],
  }),
}));
vi.mock("@/features/tags/tags.queries", () => ({
  tagsQueries: { getTagsOptions: () => ({}) },
}));
vi.mock("../products.mutations", () => ({
  productMutations: {
    createProduct: () => ({ isPending: false, mutate: vi.fn() }),
  },
}));
afterEach(cleanup);
it("keeps selected tags when filtering and clearing search", () => {
  render(<NewProductForm />);
  const search = screen.getByRole("searchbox", { name: "Search tags" });
  fireEvent.click(screen.getByRole("button", { name: "Coffee" }));
  fireEvent.change(search, { target: { value: " GRO " } });
  expect(screen.getByText("Grocery")).toBeTruthy();
  expect(screen.queryByText("Coffee")).toBeNull();
  fireEvent.change(search, { target: { value: "" } });
  expect(
    screen.getByRole("button", { name: "Coffee", pressed: true }),
  ).toBeTruthy();
});
it("marks the empty name invalid on blur", async () => {
  render(<NewProductForm />);
  const name = screen.getByRole("textbox", { name: "Product name required" });
  fireEvent.blur(name);
  await screen.findByText("Name is required");
  expect(name.getAttribute("aria-invalid")).toBe("true");
});
