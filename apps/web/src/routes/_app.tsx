import { LayoutWidthProvider } from "@/hooks/use-wide-layout";
import { AuthProvider } from "@/features/auth/auth.provider";
import { OfflineBanner } from "@/components/custom/offline-banner";
import { MobileNav } from "@/components/custom/mobile-nav";
import { DesktopSidebar } from "@/features/sidebar/desktop-sidebar";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import z from "zod";
import { zodValidator } from "@tanstack/zod-adapter";
import { FeatureFlagsProvider } from "@/features/feature-flags/feature-flags.provider";
import { appShellQueries } from "@/features/app-shell/app-shell.queries";

const appSearchSchema = z.object({
  month: z.number().optional(),
  year: z.number().optional(),
});

export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ context, location }) => {
    // Cached after the first load (and hydrated from SSR), so client-side
    // navigations don't wait on a server round trip here.
    const shell = await context.queryClient.ensureQueryData({
      ...appShellQueries.getAppShellOptions(),
      revalidateIfStale: true,
    });

    if (!shell) {
      throw redirect({
        to: "/login",
        search: { redirect: location.href },
      });
    }

    return shell;
  },
  validateSearch: zodValidator(appSearchSchema),
  component: AppLayout,
});

function AppLayout() {
  const { sidebarCollapsed, featureFlags } = Route.useRouteContext();

  return (
    <AuthProvider>
      <FeatureFlagsProvider featureFlags={featureFlags}>
        <OfflineBanner />
        {/* One <Outlet />: the page renders once. Desktop shows the sidebar,
            mobile the bottom nav. */}
        <div className="min-h-screen bg-background md:flex">
          <div className="sticky top-0 hidden h-screen self-start md:block">
            <DesktopSidebar defaultCollapsed={sidebarCollapsed} />
          </div>
          <main className="min-w-0 flex-1 px-4 pt-6 pb-28 md:px-6 md:py-8">
            <LayoutWidthProvider>
              <Outlet />
            </LayoutWidthProvider>
          </main>
          <div className="md:hidden">
            <MobileNav />
          </div>
        </div>
      </FeatureFlagsProvider>
    </AuthProvider>
  );
}
