import type { QueryResolver } from "@/lib/tanstack-query/query-resolvers";
import { queryOptions } from "@tanstack/react-query";
import { shoppingController } from "./shopping.controller";

export const SHOPPING_QUERY_KEY = "shopping";

function getShoppingListOptions() {
  return queryOptions({
    queryKey: [SHOPPING_QUERY_KEY],
    queryFn: shoppingController.getShoppingList,
  });
}

export const shoppingQueries = {
  getShoppingListOptions,
};

export const shoppingQueryResolver: Record<string, QueryResolver> = {
  [SHOPPING_QUERY_KEY]: () => getShoppingListOptions(),
};
