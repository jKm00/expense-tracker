import type { QueryResolver } from "@/lib/tanstack-query/query-resolvers";
import { queryOptions } from "@tanstack/react-query";
import { shortcutController } from "./shortcuts.controller";

export const SHORTCUT_QUERY_KEY = "shortcuts";

function getShortcutsOptions() {
  return queryOptions({
    queryKey: [SHORTCUT_QUERY_KEY],
    queryFn: shortcutController.getShortcuts,
  });
}

function getShortcutOptions(shortcutId: string) {
  return queryOptions({
    queryKey: [SHORTCUT_QUERY_KEY, shortcutId],
    queryFn: () => shortcutController.getShortcut({ data: { shortcutId } }),
  });
}

export const shortcutQueries = {
  getShortcutsOptions,
  getShortcutOptions,
};

export const shortcutQueryResolver: Record<string, QueryResolver> = {
  [SHORTCUT_QUERY_KEY]: ([, id]) => {
    if (id === undefined) return getShortcutsOptions();
    return typeof id === "string" ? getShortcutOptions(id) : undefined;
  },
};
