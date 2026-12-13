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
        <div className="min-h-screen bg-background">
          {/* Desktop: sidebar + content */}
          <div className="hidden md:flex">
            <DesktopSidebar defaultCollapsed={sidebarCollapsed} />
            <main className="flex-1 min-w-0">
              <div className="px-6 py-8">
                <Outlet />
              </div>
            </main>
          </div>

          {/* Mobile: content + bottom nav */}
          <div className="md:hidden flex flex-col min-h-screen">
            <main className="flex-1 px-4 pt-6 pb-28">
              <Outlet />
            </main>
            <MobileNav />
          </div>
        </div>
      </FeatureFlagsProvider>
    </AuthProvider>
  );
}
