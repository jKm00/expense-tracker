// @vitest-environment node
import { describe, expect, it } from "vitest";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import {
  applyRefreshedQueries,
  flushDeferredQueries,
  getRegisteredSingleFlightQueryClient,
  pickQueriesToRefresh,
  registerSingleFlightQueryClient,
  trackGroups,
} from "./single-flight";

function setup() {
  const qc = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  const fetched: string[] = [];
  // Seeds a cached query, optionally shown on screen (with an observer).
  const seed = (key: unknown[], data: unknown, onScreen = false) => {
    qc.setQueryData(key, data);
    if (onScreen) {
      new QueryObserver(qc, {
        queryKey: key,
        queryFn: () => {
          fetched.push(JSON.stringify(key));
          return data;
        },
      }).subscribe(() => {});
    }
    return qc.getQueryCache().find({ queryKey: key, exact: true })!;
  };
  return { qc, seed, fetched };
}

describe("registerSingleFlightQueryClient", () => {
  it("never keeps a query client on the server", () => {
    // In the node environment there is no window, like during SSR.
    registerSingleFlightQueryClient(new QueryClient());
    expect(getRegisteredSingleFlightQueryClient()).toBeNull();
  });
});

describe("pickQueriesToRefresh", () => {
  it("only picks on-screen, finite queries", () => {
    const { seed } = setup();
    const shown = seed(["transactions", 2026, 11], [null, []], true);
    const hidden = seed(["transactions", 2026, 10], [null, []]);
    const infinite = seed(["transactions", "feed"], { pages: [], pageParams: [] }, true);

    expect(pickQueriesToRefresh([shown, hidden, infinite])).toEqual([shown]);
  });
});

describe("applyRefreshedQueries", () => {
  it("writes refreshed data and marks the rest stale", async () => {
    const { qc, seed } = setup();
    const list = seed(["transactions", 2026, 11], [null, ["old"]], true);
    const other = seed(["transactions", 2026, 10], [null, ["old"]]);

    await applyRefreshedQueries(qc, ["transactions"], [list, other], [
      { queryHash: list.queryHash, data: [null, ["new"]] },
    ]);

    expect(list.state.data).toEqual([null, ["new"]]);
    expect(other.state.isInvalidated).toBe(true);
  });

  it("keeps a deleted item's cached data instead of writing the error", async () => {
    const { qc, seed, fetched } = setup();
    const detail = seed(["products", "p1"], [null, { id: "p1" }], true);

    await applyRefreshedQueries(qc, ["products"], [detail], [
      { queryHash: detail.queryHash, data: [{ reason: "PRODUCT_NOT_FOUND" }, null] },
    ]);

    expect(detail.state.data).toEqual([null, { id: "p1" }]);
    expect(detail.state.isInvalidated).toBe(true);
    expect(fetched).toEqual([]);
  });

  it("defers writes while another mutation on the same group runs", async () => {
    const { qc, seed, fetched } = setup();
    const detail = seed(["transactions", "t1"], [null, { tags: ["a", "b"] }], true);
    const groups = ["transactions"];

    trackGroups(groups, 1);
    trackGroups(groups, 1);
    // The first response is older than the second mutation's optimistic data.
    await applyRefreshedQueries(qc, groups, [detail], [
      { queryHash: detail.queryHash, data: [null, { tags: ["a"] }] },
    ]);
    expect(detail.state.data).toEqual([null, { tags: ["a", "b"] }]);
    trackGroups(groups, -1);
    flushDeferredQueries(qc);
    expect(fetched).toEqual([]);

    // The last one writes, and nothing is left to refetch.
    await applyRefreshedQueries(qc, groups, [detail], [
      { queryHash: detail.queryHash, data: [null, { tags: ["a", "b"] }] },
    ]);
    trackGroups(groups, -1);
    flushDeferredQueries(qc);
    expect(detail.state.data).toEqual([null, { tags: ["a", "b"] }]);
    expect(fetched).toEqual([]);
  });

  it("is not held back by mutations on other groups", async () => {
    const { qc, seed } = setup();
    const list = seed(["transactions", 2026, 11], [null, ["old"]], true);

    trackGroups(["scans"], 1);
    trackGroups(["transactions"], 1);
    await applyRefreshedQueries(qc, ["transactions"], [list], [
      { queryHash: list.queryHash, data: [null, ["new"]] },
    ]);
    trackGroups(["transactions"], -1);
    trackGroups(["scans"], -1);

    expect(list.state.data).toEqual([null, ["new"]]);
  });

  it("refetches deferred on-screen queries the last mutation didn't refresh", async () => {
    const { qc, seed, fetched } = setup();
    const kpis = seed(["transactions", "kpis", 2026, 11], [null, {}], true);

    trackGroups(["transactions"], 1);
    trackGroups(["transactions"], 1);
    await applyRefreshedQueries(qc, ["transactions"], [kpis], []);
    trackGroups(["transactions"], -1);
    flushDeferredQueries(qc);
    expect(fetched).toEqual([]);

    trackGroups(["transactions"], -1);
    flushDeferredQueries(qc);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fetched).toEqual([JSON.stringify(["transactions", "kpis", 2026, 11])]);
  });

  it("doesn't write over a queued mutation's optimistic update", async () => {
    const { qc, seed, fetched } = setup();
    const detail = seed(["products", "p1"], [null, { tags: ["a", "b"] }], true);
    let finishFirst = () => {};
    const scope = { id: "product-tags" };
    const first = qc.getMutationCache().build(qc, {
      scope,
      mutationFn: () => new Promise<void>((resolve) => (finishFirst = resolve)),
    });
    const queued = qc.getMutationCache().build(qc, {
      scope,
      mutationFn: async () => {},
    });
    const running = first.execute(undefined);
    void queued.execute(undefined);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(queued.state.isPaused).toBe(true);

    // The first toggle's response doesn't know about the queued one yet.
    trackGroups(["products"], 1);
    await applyRefreshedQueries(qc, ["products"], [detail], [
      { queryHash: detail.queryHash, data: [null, { tags: ["a"] }] },
    ]);
    trackGroups(["products"], -1);
    flushDeferredQueries(qc);

    expect(detail.state.data).toEqual([null, { tags: ["a", "b"] }]);
    expect(fetched).toEqual([]);
    finishFirst();
    await running;
  });
});
