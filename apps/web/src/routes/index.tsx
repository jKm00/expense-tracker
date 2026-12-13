import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { getSession } from "@/features/auth/auth.utils";
import { LandingPage } from "@/features/landing/components/landing-page";

export const Route = createFileRoute("/")({
  loader: async () => {
    const session = await getSession();
    return { isLoggedIn: !!session };
  },
  component: LandingRoute,
});

function LandingRoute() {
  const { isLoggedIn } = Route.useLoaderData();
  const navigate = useNavigate();

  useEffect(() => {
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as { standalone?: boolean }).standalone === true;

    if (isStandalone) {
      navigate({ to: "/dashboard" });
    }
  }, [navigate]);

  return <LandingPage isLoggedIn={isLoggedIn} />;
}
