import type { QueryResolver } from "@/lib/tanstack-query/query-resolvers";
import { queryOptions } from "@tanstack/react-query";
import { storeController } from "./stores.controller";

export const STORE_QUERY_KEY = "stores";

function getStoresOptions() {
  return queryOptions({
    queryKey: [STORE_QUERY_KEY],
    queryFn: storeController.getStores,
  });
}

export const storeQueries = {
  getStoresOptions,
};

export const storeQueryResolver: Record<string, QueryResolver> = {
  [STORE_QUERY_KEY]: () => getStoresOptions(),
};
