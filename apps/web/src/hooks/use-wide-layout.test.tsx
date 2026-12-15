// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LayoutWidthProvider, useWideLayout } from "./use-wide-layout";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("renders the next page wide immediately and tracks changes in available space", () => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 1100, 800),
  );
  let resize: (width: number) => void;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: ResizeObserverCallback) {
        resize = (width) =>
          callback(
            [
              {
                contentRect: new DOMRect(0, 0, width, 800),
              } as ResizeObserverEntry,
            ],
            this as ResizeObserver,
          );
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const renders: boolean[] = [];
  function Page() {
    const wide = useWideLayout();
    renders.push(wide);
    return null;
  }
  const { rerender } = render(
    <LayoutWidthProvider>
      <Page key="home" />
    </LayoutWidthProvider>,
  );
  renders.length = 0;
  rerender(
    <LayoutWidthProvider>
      <Page key="products" />
    </LayoutWidthProvider>,
  );
  expect(renders).toEqual([true]);
  act(() => resize(1099));
  expect(renders.at(-1)).toBe(false);
  act(() => resize(1100));
  expect(renders.at(-1)).toBe(true);
});
