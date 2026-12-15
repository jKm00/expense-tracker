import { useAuth } from "@/features/auth/auth.provider";
import { authClient } from "@/features/auth/auth-client";
import { ThemePicker } from "@/features/themes";
import { YearInReviewCard } from "@/features/year-in-review/components/year-in-review-card";
import { DataPortabilityCard } from "@/features/data-portability/data-portability.card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LoaderButton } from "@/components/custom/loader.button";
import { appShellQueries } from "@/features/app-shell/app-shell.queries";
import {
  PageHeader,
  PageHeaderTitle,
  PageHeaderDescription,
  PageHeaderActions,
} from "@/components/custom/page-header";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { LogOutIcon, Palette } from "lucide-react";

export const Route = createFileRoute("/_app/dashboard/profile")({
  component: RouteComponent,
});

function RouteComponent() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isSigningOut, setIsSigningOut] = useState(false);

  function getInitials(name: string): string {
    return name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  }

  async function handleSignOut() {
    setIsSigningOut(true);
    const { error } = await authClient.signOut();
    if (error) {
      setIsSigningOut(false);
      return;
    }
    // The layout reads the session from the query cache, so forget it before
    // leaving: any later navigation into the app then asks the server and
    // redirects to login (also when the installed app redirects "/" to the
    // dashboard). The rest of the user's cached data is dropped once the app
    // pages are gone, so they don't refetch without a session.
    queryClient.setQueryData(
      appShellQueries.getAppShellOptions().queryKey,
      null,
    );
    await navigate({ to: "/" });
    queryClient.clear();
  }

  return (
    <div className="@container/settings mx-auto max-w-[1840px]">
      <div className="mx-auto max-w-4xl space-y-6 @min-[1100px]/settings:max-w-none">
        <PageHeader>
          <PageHeaderTitle>Settings</PageHeaderTitle>
          <PageHeaderDescription>
            Manage your account, appearance and data
          </PageHeaderDescription>
          <PageHeaderActions>
            <LoaderButton
              variant="outline"
              onClick={handleSignOut}
              size="sm"
              isLoading={isSigningOut}
            >
              <LogOutIcon className="size-4" />
              <span className="sr-only sm:not-sr-only">Sign Out</span>
            </LoaderButton>
          </PageHeaderActions>
        </PageHeader>

        <div className="flex flex-col gap-6 @min-[1100px]/settings:flex-row @min-[1100px]/settings:*:min-w-0 @min-[1100px]/settings:*:flex-1 [&>a>div]:h-full [&>a>div]:justify-center">
          {/* User Info */}
          <Card>
            <CardContent className="flex items-center gap-4 py-2">
              <Avatar className="size-12 ring-2 ring-border">
                {user?.image && (
                  <AvatarImage src={user.image} alt={user.name ?? "User"} />
                )}
                <AvatarFallback className="text-sm font-semibold">
                  {user?.name ? getInitials(user.name) : "?"}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="text-base font-semibold truncate">
                  {user?.name ?? "Unknown"}
                </p>
                <p className="text-sm text-muted-foreground truncate">
                  {user?.email ?? ""}
                </p>
              </div>
            </CardContent>
          </Card>

          <YearInReviewCard />
        </div>
        <div className="grid min-w-0 items-start gap-6 @min-[1100px]/settings:grid-cols-2">
          {/* Preferences */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted">
                  <Palette className="size-4 text-muted-foreground" />
                </div>
                <div>
                  <CardTitle>Appearance</CardTitle>
                  <CardDescription>
                    Choose a palette and light or dark mode
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <ThemePicker />
            </CardContent>
          </Card>

          <DataPortabilityCard />
        </div>
      </div>
    </div>
  );
}
