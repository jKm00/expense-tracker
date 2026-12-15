import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { SplitView } from "./split-view";

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  Outlet: () => <div>Selected product</div>,
}));

it("ships the list, overview and selected detail once before hydration", () => {
  const html = renderToStaticMarkup(
    <SplitView
      to="/dashboard/products"
      selectedId="milk"
      header="Products"
      overviewLabel="Overview"
      overview="Catalog totals"
    >
      Product list
    </SplitView>,
  );
  for (const text of ["Product list", "Catalog totals", "Selected product"]) {
    expect(html.split(text)).toHaveLength(2);
  }
});
