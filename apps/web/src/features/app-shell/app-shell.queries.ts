import { queryOptions } from "@tanstack/react-query";
import { appShellController } from "./app-shell.controller";

export const APP_SHELL_QUERY_KEY = "app-shell";

function getAppShellOptions() {
  return queryOptions({
    queryKey: [APP_SHELL_QUERY_KEY],
    queryFn: () => appShellController.getAppShell(),
    // The layout reads this on every navigation. Serve it from the cache and
    // revalidate in the background instead of blocking navigation on it.
    staleTime: 1000 * 60 * 5,
  });
}

export const appShellQueries = {
  getAppShellOptions,
};
