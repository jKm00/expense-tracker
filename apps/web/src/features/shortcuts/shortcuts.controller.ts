import { singleFlight } from "@/lib/tanstack-query/single-flight";
import { HOME_QUERY_KEY } from "@/features/home/home.queries";
import { SHORTCUT_QUERY_KEY } from "@/features/shortcuts/shortcuts.queries";
import { MONTHLY_REPORT_QUERY_KEY } from "@/features/monthly-report/monthly-report.queries";
import { PRODUCT_QUERY_KEY } from "@/features/products/products.queries";
import { TRANSACTION_QUERY_KEY } from "@/features/transactions/transactions.queries";
import { YEAR_IN_REVIEW_QUERY_KEY } from "@/features/year-in-review/year-in-review.queries";
import { createServerFn } from "@tanstack/react-start";
import { authenticated } from "../auth/auth.utils";
import { shortcutService } from "./shortcuts.service";
import {
  applyShortcutSchema,
  createShortcutSchema,
  deleteShortcutSchema,
  getShortcutSchema,
  reorderShortcutsSchema,
  updateShortcutSchema,
} from "./shortcuts.dtos";

const getShortcuts = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .handler(async ({ context }) => {
    return await shortcutService.getShortcuts(context.user.id);
  });

const getShortcut = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(getShortcutSchema)
  .handler(async ({ context, data }) => {
    return await shortcutService.getShortcut(context.user.id, data.shortcutId);
  });

const createShortcut = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [SHORTCUT_QUERY_KEY, HOME_QUERY_KEY])])
  .validator(createShortcutSchema)
  .handler(async ({ context, data }) => {
    return await shortcutService.createShortcut(context.user.id, data);
  });

const updateShortcut = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [SHORTCUT_QUERY_KEY, HOME_QUERY_KEY])])
  .validator(updateShortcutSchema)
  .handler(async ({ context, data }) => {
    const { shortcutId, ...rest } = data;
    return await shortcutService.updateShortcut(
      context.user.id,
      shortcutId,
      rest,
    );
  });

const deleteShortcut = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [SHORTCUT_QUERY_KEY, HOME_QUERY_KEY])])
  .validator(deleteShortcutSchema)
  .handler(async ({ context, data }) => {
    return await shortcutService.deleteShortcut(
      context.user.id,
      data.shortcutId,
    );
  });

const reorderShortcuts = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [SHORTCUT_QUERY_KEY])])
  .validator(reorderShortcutsSchema)
  .handler(async ({ context, data }) => {
    return await shortcutService.reorderShortcuts(
      context.user.id,
      data.shortcutIds,
    );
  });

const applyShortcut = createServerFn({ method: "POST" })
  .middleware([
    authenticated,
    singleFlight(() => [
      TRANSACTION_QUERY_KEY,
      MONTHLY_REPORT_QUERY_KEY,
      PRODUCT_QUERY_KEY,
      YEAR_IN_REVIEW_QUERY_KEY,
    ]),
  ])
  .validator(applyShortcutSchema)
  .handler(async ({ context, data }) => {
    return await shortcutService.applyShortcut(context.user.id, data);
  });

export const shortcutController = {
  applyShortcut,
  reorderShortcuts,
  getShortcuts,
  getShortcut,
  createShortcut,
  updateShortcut,
  deleteShortcut,
};
