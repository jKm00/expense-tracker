import { singleFlight } from "@/lib/tanstack-query/single-flight";
import { PRODUCT_QUERY_KEY } from "@/features/products/products.queries";
import { SHOPPING_QUERY_KEY } from "@/features/shopping/shopping.queries";
import { TRANSACTION_QUERY_KEY } from "@/features/transactions/transactions.queries";
import { YEAR_IN_REVIEW_QUERY_KEY } from "@/features/year-in-review/year-in-review.queries";
import { createServerFn } from "@tanstack/react-start";
import { authenticated } from "../auth/auth.utils";
import { shoppingService } from "./shopping.service";
import {
  addShoppingItemSchema,
  completeShoppingSchema,
  removeShoppingItemSchema,
  toggleShoppingItemSchema,
} from "./shopping.dtos";
import { MONTHLY_REPORT_QUERY_KEY } from "@/features/monthly-report/monthly-report.queries";

const getShoppingList = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .handler(async ({ context }) => {
    const userId = context.user.id;
    return await shoppingService.getShoppingList(userId);
  });

const addShoppingItem = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [SHOPPING_QUERY_KEY, PRODUCT_QUERY_KEY])])
  .validator(addShoppingItemSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    return await shoppingService.addShoppingItem(userId, data);
  });

const toggleShoppingItem = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [SHOPPING_QUERY_KEY])])
  .validator(toggleShoppingItemSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    return await shoppingService.toggleShoppingItem(
      userId,
      data.shoppingItemId,
      data.checked,
    );
  });

const removeShoppingItem = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [SHOPPING_QUERY_KEY])])
  .validator(removeShoppingItemSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    return await shoppingService.removeShoppingItem(userId, data.shoppingItemId);
  });

const clearCompletedShoppingItems = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [SHOPPING_QUERY_KEY])])
  .handler(async ({ context }) => {
    const userId = context.user.id;
    return await shoppingService.clearCompletedShoppingItems(userId);
  });

const clearShoppingList = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [SHOPPING_QUERY_KEY])])
  .handler(async ({ context }) => {
    const userId = context.user.id;
    return await shoppingService.clearShoppingList(userId);
  });

const completeShopping = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [TRANSACTION_QUERY_KEY, MONTHLY_REPORT_QUERY_KEY, PRODUCT_QUERY_KEY, YEAR_IN_REVIEW_QUERY_KEY])])
  .validator(completeShoppingSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    return await shoppingService.completeShopping(userId, data);
  });

export const shoppingController = {
  getShoppingList,
  addShoppingItem,
  toggleShoppingItem,
  removeShoppingItem,
  clearCompletedShoppingItems,
  clearShoppingList,
  completeShopping,
};
