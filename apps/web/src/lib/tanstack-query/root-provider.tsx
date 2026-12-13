import { QueryClient } from "@tanstack/react-query";

const ONE_DAY_MS = 1000 * 60 * 60 * 24;

export function getContext() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // Keep unused data in memory for a day so going back to a page
        // renders instantly. The cache is not saved to the browser: it lives
        // only as long as the tab.
        gcTime: ONE_DAY_MS,
        // Treat data as fresh for a short while so revisiting a page renders
        // straight from the cache instead of refetching on every mount and
        // route preload. Mutations keep the cache current in the meantime.
        staleTime: 1000 * 30,
      },
    },
  });
  return {
    queryClient,
  };
}
