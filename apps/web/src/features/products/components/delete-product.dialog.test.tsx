// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DeleteProductDialog } from "./delete-product.dialog";

const { navigate, mutate } = vi.hoisted(() => ({
  navigate: vi.fn(),
  mutate: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));
vi.mock("../products.mutations", () => ({
  productMutations: { deleteProduct: () => ({ mutate, isPending: false }) },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("keeps the tab and skips the draft prompt only after a successful archive", () => {
  render(<DeleteProductDialog productId="milk">Delete</DeleteProductDialog>);
  fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  const confirm = screen.getByRole("button", { name: "Delete product" });
  mutate.mockImplementationOnce((_, options) =>
    options.onSuccess([{ reason: "PRODUCT_DB_ERROR" }, null]),
  );
  fireEvent.click(confirm);
  expect(navigate).not.toHaveBeenCalled();
  mutate.mockImplementationOnce((_, options) =>
    options.onSuccess([null, true]),
  );
  fireEvent.click(confirm);
  expect(navigate).toHaveBeenCalledWith({
    to: "/dashboard/products",
    search: true,
    replace: true,
    resetScroll: false,
    ignoreBlocker: true,
  });
});
