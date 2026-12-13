import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { auth } from "@/features/auth";
import { featureFlagService } from "@/features/feature-flags/feature-flags.service";
import { themesService } from "@/features/themes/themes.service";
import { parseSidebarCollapsedCookie } from "@/features/sidebar/sidebar-preferences";

// Everything the `/_app` layout needs, in one round trip. Returns null when
// there is no session so the route can redirect to login with the page's URL.
const getAppShell = createServerFn({ method: "GET" }).handler(async () => {
  const headers = getRequestHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) return null;

  const [[, theme], featureFlags] = await Promise.all([
    themesService.getTheme(session.user.id),
    featureFlagService.getAll({
      userIdentifier: session.user.email.toLowerCase(),
    }),
  ]);

  return {
    user: session.user,
    sidebarCollapsed: parseSidebarCollapsedCookie(headers.get("cookie")),
    featureFlags,
    theme,
  };
});

export const appShellController = {
  getAppShell,
};
