import { createMiddleware } from "@tanstack/react-start";
import {
  hashKey,
  type Query,
  type QueryClient,
} from "@tanstack/react-query";
import { resolveRefreshableQuery } from "./query-resolvers";
import {
  getLogger,
  runWithDetachedLogContext,
} from "@/features/logger/logger.context";

/*
 * Single-flight mutations.
 *
 * A mutation server function declares which query groups it affects:
 *
 *   createServerFn({ method: "POST" })
 *     .middleware([authenticated, singleFlight(() => [TRANSACTION_QUERY_KEY])])
 *
 * The groups are passed as a function because controllers and query modules
 * import each other; the keys are only read once a request runs.
 *
 * Before the request, the client half collects the cached queries in those
 * groups and sends their keys along. After the mutation, the server half runs
 * those queries in the same request and sends the fresh data back. The client
 * half writes it into the query cache. The UI updates from one round trip,
 * with data computed by the server, so there's no client-side stitching.
 *
 * Only on-screen queries are re-run (at most MAX_REFRESHED_QUERIES). The
 * rest of the affected queries are invalidated: off-screen ones are marked
 * stale, and on-screen ones that can't be re-run (infinite queries) refetch.
 */

const MAX_REFRESHED_QUERIES = 12;

// Keys travel as JSON (the query hash), data as whatever the query returns.
type RefreshedQuery = { queryHash: string; data: unknown };

// The browser's query client, set once in getRouter. This module is shared by
// every request on the server, so it must never hold a server-side client:
// that would let one user's queries be read while handling another user's
// mutation. registerSingleFlightQueryClient refuses to run on the server.
let browserQueryClient: QueryClient | null = null;

export function registerSingleFlightQueryClient(queryClient: QueryClient) {
  if (typeof window === "undefined") return;
  browserQueryClient = queryClient;
}

export function getRegisteredSingleFlightQueryClient() {
  return browserQueryClient;
}

function isInfiniteQuery(query: Query) {
  const data = query.state.data;
  return typeof data === "object" && data !== null && "pages" in data;
}

function findAffectedQueries(qc: QueryClient, groups: readonly string[]) {
  return groups.flatMap((group) =>
    qc.getQueryCache().findAll({ queryKey: [group] }),
  );
}

export function pickQueriesToRefresh(queries: Query[]) {
  // Only on-screen queries are worth re-running on the server. Off-screen
  // ones are just marked stale and refetch when they're shown again.
  return queries
    .filter(
      (query) =>
        query.isActive() &&
        query.state.data !== undefined &&
        !isInfiniteQuery(query),
    )
    .sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)
    .slice(0, MAX_REFRESHED_QUERIES);
}

// Single-flight mutations in flight, counted per query group. A response is
// only written when no other mutation on the same groups is still running,
// so it can't overwrite that mutation's optimistic update. Queries skipped
// that way are refetched once the last mutation on their group finishes.
const groupsInFlight = new Map<string, number>();
const deferredQueryHashes = new Set<string>();

export function trackGroups(groups: readonly string[], delta: 1 | -1) {
  for (const group of groups) {
    const count = (groupsInFlight.get(group) ?? 0) + delta;
    if (count > 0) groupsInFlight.set(group, count);
    else groupsInFlight.delete(group);
  }
}

// A mutation waiting for its turn in a scope (see `scope` in useMutation) has
// already applied its optimistic update, so nothing may be written over it.
// It runs next and writes the final state itself.
function hasQueuedMutation(qc: QueryClient) {
  return qc
    .getMutationCache()
    .getAll()
    .some(
      (mutation) =>
        mutation.state.status === "pending" && mutation.state.isPaused,
    );
}

function shouldDeferWrites(qc: QueryClient, groups: readonly string[]) {
  return (
    groups.some((group) => (groupsInFlight.get(group) ?? 0) > 1) ||
    hasQueuedMutation(qc)
  );
}

export function flushDeferredQueries(qc: QueryClient) {
  if (hasQueuedMutation(qc)) return;
  const ready = [...deferredQueryHashes].filter((hash) => {
    const query = qc.getQueryCache().get(hash);
    const group = query?.queryKey[0];
    return typeof group !== "string" || !groupsInFlight.has(group);
  });
  if (ready.length === 0) return;
  for (const hash of ready) deferredQueryHashes.delete(hash);
  const readySet = new Set(ready);
  void qc.invalidateQueries({
    predicate: (query) => readySet.has(query.queryHash),
  });
}

export async function applyRefreshedQueries(
  qc: QueryClient,
  groups: readonly string[],
  affected: Query[],
  refreshed: RefreshedQuery[],
) {
  const affectedHashes = new Set(affected.map((query) => query.queryHash));

  if (shouldDeferWrites(qc, groups)) {
    for (const hash of affectedHashes) deferredQueryHashes.add(hash);
    void qc.invalidateQueries({
      predicate: (query) => affectedHashes.has(query.queryHash),
      refetchType: "none",
    });
    return;
  }

  const handledHashes = new Set<string>();
  const goneHashes = new Set<string>();
  for (const { queryHash, data } of refreshed) {
    const query = affected.find((q) => q.queryHash === queryHash);
    if (!query) continue;
    handledHashes.add(queryHash);
    deferredQueryHashes.delete(queryHash);

    // The query now fails, typically because the mutation deleted what it
    // shows. Keep the cached data for the page that's about to navigate away
    // instead of flashing a "not found" state; it's refetched when shown again.
    if (
      isExpectedError(data) &&
      query.state.data !== undefined &&
      !isExpectedError(query.state.data)
    ) {
      goneHashes.add(queryHash);
      continue;
    }

    // A refetch that started before the mutation would return stale data.
    await qc.cancelQueries({ queryKey: query.queryKey, exact: true });
    qc.setQueryData(query.queryKey, data);
  }

  if (goneHashes.size > 0) {
    void qc.invalidateQueries({
      predicate: (query) => goneHashes.has(query.queryHash),
      refetchType: "none",
    });
  }

  // The rest: off-screen queries are marked stale, on-screen ones that
  // couldn't be refreshed (infinite queries, over the cap) refetch.
  // Not awaited: the mutation shouldn't wait for these refetches.
  void qc.invalidateQueries({
    predicate: (query) =>
      affectedHashes.has(query.queryHash) &&
      !handledHashes.has(query.queryHash),
  });
}

function isExpectedError(result: unknown) {
  return Array.isArray(result) && result.length === 2 && result[0] != null;
}

async function runRefreshableQuery(
  queryHash: string,
  signal: AbortSignal,
): Promise<RefreshedQuery | null> {
  try {
    const queryKey: unknown = JSON.parse(queryHash);
    if (!Array.isArray(queryKey)) return null;

    const options = resolveRefreshableQuery(queryKey);
    // Only refresh keys we can rebuild exactly.
    if (!options || hashKey(options.queryKey) !== queryHash) return null;

    const data = await options.queryFn({ queryKey, signal, meta: undefined });
    return { queryHash, data };
  } catch {
    return null;
  }
}

export function singleFlight(getQueryGroups: () => readonly string[]) {
  return createMiddleware({ type: "function" })
    .client(async ({ next }) => {
      const qc = browserQueryClient;
      const groups = qc ? getQueryGroups() : [];
      const affected = qc ? findAffectedQueries(qc, groups) : [];
      const singleFlightKeys: string[] = pickQueriesToRefresh(affected).map(
        (query) => query.queryHash,
      );

      trackGroups(groups, 1);
      try {
        const result = await next({ sendContext: { singleFlightKeys } });

        // Missing when the mutation returned an expected error: nothing
        // changed, so there's nothing to refresh or invalidate.
        const { singleFlightRefreshed } = (result.context ?? {}) as {
          singleFlightRefreshed?: RefreshedQuery[];
        };
        if (qc && singleFlightRefreshed) {
          await applyRefreshedQueries(
            qc,
            groups,
            affected,
            singleFlightRefreshed,
          );
        }

        return result;
      } finally {
        trackGroups(groups, -1);
        if (qc) flushDeferredQueries(qc);
      }
    })
    .server(async ({ next, context, signal }) => {
      const result = await next();
      const mutationResult = (result as { result?: unknown }).result;
      if (isExpectedError(mutationResult)) return result;

      // Sent by the client, so don't trust the shape.
      const sentKeys: unknown = context.singleFlightKeys;
      const keys = Array.isArray(sentKeys)
        ? sentKeys
            .filter((key): key is string => typeof key === "string")
            .slice(0, MAX_REFRESHED_QUERIES)
        : [];

      // Detached so the re-run queries don't overwrite the mutation's log
      // attributes or flag it as failed (e.g. re-reading a deleted item).
      const results =
        keys.length === 0
          ? []
          : await runWithDetachedLogContext(() =>
              Promise.all(keys.map((key) => runRefreshableQuery(key, signal))),
            );
      const refreshed = results.filter(
        (query): query is RefreshedQuery => query !== null,
      );
      getLogger().addAttrs({
        singleFlightRequested: keys.length,
        singleFlightRefreshed: refreshed.length,
      });

      // Sent back to the client half above as context.
      return {
        ...result,
        sendContext: {
          ...(result.sendContext as unknown as object),
          singleFlightRefreshed: refreshed,
        },
      } as unknown as typeof result;
    });
}
