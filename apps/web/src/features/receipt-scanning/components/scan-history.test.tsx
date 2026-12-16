// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Route } from "@/routes/_app/dashboard/scans/route";

const mocks = vi.hoisted(() => ({
  mutate: vi.fn(),
  navigate: vi.fn(),
  matchRoute: vi.fn(),
  query: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options }),
  useNavigate: () => mocks.navigate,
  useRouter: () => ({
    matchRoute: mocks.matchRoute,
    state: { status: "idle" },
  }),
  useMatch: () => ({ params: { scanId: "one" } }),
  Link: () => null,
}));
vi.mock("@/components/custom/split-view", () => ({
  SplitView: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@tanstack/react-query", () => ({ useInfiniteQuery: mocks.query }));
vi.mock("../receipt-scanning.queries", () => ({
  receiptScanningQueries: { historyOptions: vi.fn() },
}));
vi.mock("../receipt-scanning.mutations", () => ({
  receiptScanningMutations: {
    createScanUpload: () => ({}),
    deleteScan: () => ({ mutate: mocks.mutate }),
  },
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const History = Route.options.component!;

async function startDelete() {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  mocks.query.mockReturnValue({
    data: {
      pages: [
        {
          items: [{ scanId: "one", fileName: "one.png", status: "completed" }],
        },
      ],
    },
  });
  render(<History />);
  fireEvent.click(screen.getByRole("button", { name: "Delete scan one.png" }));
  fireEvent.click(await screen.findByRole("button", { name: "Delete scan" }));
  return mocks.mutate.mock.calls[0][1].onSuccess;
}

it("does not close a different scan selected while deletion was pending", async () => {
  const complete = await startDelete();
  mocks.matchRoute.mockReturnValue(false);
  act(() => complete([null, null]));
  expect(mocks.navigate).not.toHaveBeenCalled();
});

it("can retry unlinking after the deleted receipt disappears from history", async () => {
  const complete = await startDelete();
  mocks.query.mockReturnValue({ data: { pages: [{ items: [] }] } });
  act(() =>
    complete([
      { reason: "UNLINK_RECEIPT_FAILED", message: "Could not unlink receipt" },
    ]),
  );
  expect(
    screen.queryByRole("button", { name: "Delete scan one.png" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(mocks.mutate).toHaveBeenCalledTimes(2);
  expect(mocks.mutate.mock.calls[1][0]).toBe("one");
});
