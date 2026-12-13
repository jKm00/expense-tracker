import type {
  DataTag,
  InferDataFromTag,
  QueryClient,
  QueryKey,
} from "@tanstack/react-query";

// The ok data of a cached [error, data] result tuple.
type OkData<TResult> = TResult extends readonly [unknown, infer TData]
  ? NonNullable<TData>
  : never;

/**
 * Optimistically updates the ok data of a cached result tuple before the
 * server responds. Returns a rollback for when the mutation fails; it restores
 * the snapshot and refetches, since other updates may have landed meanwhile.
 *
 * On success there's nothing to do: the single-flight middleware replaces the
 * optimistic data with the server's.
 */
export async function optimisticallyUpdate<
  TKey extends DataTag<QueryKey, unknown, unknown>,
>(
  qc: QueryClient,
  queryKey: TKey,
  update: (
    data: OkData<InferDataFromTag<unknown, TKey>>,
  ) => OkData<InferDataFromTag<unknown, TKey>>,
) {
  await qc.cancelQueries({ queryKey, exact: true });
  const previous = qc.getQueryData(queryKey);

  if (Array.isArray(previous) && previous[1] != null) {
    qc.setQueryData(queryKey, [null, update(previous[1])] as never);
  }

  return () => {
    qc.setQueryData(queryKey, previous as never);
    void qc.invalidateQueries({ queryKey, exact: true });
  };
}
