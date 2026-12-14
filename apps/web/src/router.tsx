import { createRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import * as TanstackQuery from "@/lib/tanstack-query/root-provider";
import {
  RootNotFoundPage,
  RootUnexpectedErrorPage,
} from "@/components/custom/errors/root-error-pages";
import { registerSingleFlightQueryClient } from "@/lib/tanstack-query/single-flight";
import { SkeletonPage } from "@/components/custom/skeletons/skeleton-page";
import { recordRenderError } from "@/features/logger/logger.context";

// Import the generated route tree
import { routeTree } from "./routeTree.gen";

// Create a new router instance
export const getRouter = () => {
  const rqContext = TanstackQuery.getContext();
  // No-op on the server; see single-flight.ts.
  registerSingleFlightQueryClient(rqContext.queryClient);

  const router = createRouter({
    routeTree,
    context: {
      ...rqContext,
    },

    defaultPreload: "intent",
    // Fallback for any route that suspends without its own Suspense boundary.
    defaultPendingComponent: () => <SkeletonPage />,
    defaultNotFoundComponent: RootNotFoundPage,
    defaultErrorComponent: RootUnexpectedErrorPage,
  });

  // The router calls onError only on the route whose beforeLoad/loader failed,
  // and has no router-wide option, so attach it to every route. On the server
  // this puts the cause on the request log; in the browser it's a no-op.
  for (const route of Object.values(router.routesById)) {
    const onError = route.options.onError;
    route.options.onError = (error: unknown) => {
      recordRenderError(error);
      onError?.(error);
    };
  }

  setupRouterSsrQueryIntegration({
    router,
    queryClient: rqContext.queryClient as never,
  });

  return router;
};
