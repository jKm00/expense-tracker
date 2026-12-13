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
 * Queries that can't be refreshed this way (infinite queries, or more than
 * MAX_REFRESHED_QUERIES) are invalidated: they refetch if they're on screen
 * and are marked stale otherwise.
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

function pickQueriesToRefresh(queries: Query[]) {
  return queries
    .filter((query) => query.state.data !== undefined && !isInfiniteQuery(query))
    .sort((a, b) => {
      // On-screen queries first, then the most recently used.
      const active = Number(b.isActive()) - Number(a.isActive());
      return active !== 0 ? active : b.state.dataUpdatedAt - a.state.dataUpdatedAt;
    })
    .slice(0, MAX_REFRESHED_QUERIES);
}

async function applyRefreshedQueries(
  qc: QueryClient,
  affected: Query[],
  refreshed: RefreshedQuery[],
) {
  const affectedHashes = new Set(affected.map((query) => query.queryHash));

  // Another mutation is still in flight. Its optimistic update may not be in
  // this response yet, so don't overwrite it: mark the data stale and let the
  // last mutation to finish write the final state.
  if (qc.isMutating() > 1) {
    void qc.invalidateQueries({
      predicate: (query) => affectedHashes.has(query.queryHash),
      refetchType: "none",
    });
    return;
  }

  const refreshedHashes = new Set<string>();
  for (const { queryHash, data } of refreshed) {
    const query = affected.find((q) => q.queryHash === queryHash);
    if (!query) continue;
    // A refetch that started before the mutation would return stale data.
    await qc.cancelQueries({ queryKey: query.queryKey, exact: true });
    qc.setQueryData(query.queryKey, data);
    refreshedHashes.add(queryHash);
  }

  // Not awaited: the mutation shouldn't wait for these refetches.
  void qc.invalidateQueries({
    predicate: (query) =>
      affectedHashes.has(query.queryHash) &&
      !refreshedHashes.has(query.queryHash),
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
      const affected = qc ? findAffectedQueries(qc, getQueryGroups()) : [];
      const singleFlightKeys: string[] = pickQueriesToRefresh(affected).map(
        (query) => query.queryHash,
      );

      const result = await next({ sendContext: { singleFlightKeys } });

      if (qc) {
        const { singleFlightRefreshed } = (result.context ?? {}) as {
          singleFlightRefreshed?: RefreshedQuery[];
        };
        await applyRefreshedQueries(qc, affected, singleFlightRefreshed ?? []);
      }

      return result;
    })
    .server(async ({ next, context, signal }) => {
      const result = await next();
      const keys: string[] = (context.singleFlightKeys ?? []).slice(
        0,
        MAX_REFRESHED_QUERIES,
      );
      const mutationResult = (result as { result?: unknown }).result;

      if (keys.length === 0 || isExpectedError(mutationResult)) {
        return result;
      }

      // Detached so the re-run queries don't overwrite the mutation's log
      // attributes or flag it as failed (e.g. re-reading a deleted item).
      const refreshed = (
        await runWithDetachedLogContext(() =>
          Promise.all(keys.map((key) => runRefreshableQuery(key, signal))),
        )
      ).filter((query): query is RefreshedQuery => query !== null);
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
