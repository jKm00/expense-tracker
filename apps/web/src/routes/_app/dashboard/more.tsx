import { BetaBadge } from "@/components/custom/beta-badge";
import {
  PageHeader,
  PageHeaderTitle,
  PageHeaderDescription,
} from "@/components/custom/page-header";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarRange,
  FileImage,
  Package,
  Plug,
  Repeat,
  Store,
  Tag,
  User,
  Zap,
} from "lucide-react";

export const Route = createFileRoute("/_app/dashboard/more")({
  component: RouteComponent,
});

function RouteComponent() {
  const mainMenuItems = [
    {
      label: "Year overview",
      description: "Your whole year, product by product",
      href: "/dashboard/year-overview",
      icon: CalendarRange,
      version: undefined,
    },
    {
      label: "Scan",
      description: "Upload and review receipts",
      href: "/dashboard/scans",
      icon: FileImage,
      version: undefined,
    },
    {
      label: "Products",
      description: "Manage your product catalog",
      href: "/dashboard/products",
      icon: Package,
      version: undefined,
    },
    {
      label: "Stores",
      description: "Merge store names",
      href: "/dashboard/stores",
      icon: Store,
      version: undefined,
    },
    {
      label: "Recurring",
      description: "Track recurring expenses",
      href: "/dashboard/recurring",
      icon: Repeat,
      version: undefined,
    },
    {
      label: "Shortcuts",
      description: "One-tap transactions",
      href: "/dashboard/shortcuts",
      icon: Zap,
      version: undefined,
    },
    {
      label: "Tags",
      description: "Organize with categories",
      href: "/dashboard/tags",
      icon: Tag,
      version: undefined,
    },
  ] as const;

  const secondaryMenuItems = [
    {
      label: "Integrations",
      description: "Manage import tokens",
      href: "/dashboard/integrations",
      icon: Plug,
      version: undefined,
    },
    {
      label: "Profile",
      description: "Manage your account",
      href: "/dashboard/profile",
      icon: User,
    },
  ] as const;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader>
        <PageHeaderTitle>More</PageHeaderTitle>
        <PageHeaderDescription>
          Additional features and settings
        </PageHeaderDescription>
      </PageHeader>
      <div className="overflow-hidden rounded-xl border border-border/60 bg-card">
        {mainMenuItems.map((item, idx) => {
          return (
            <Link key={item.label} to={item.href} className="block">
              <div
                className={`flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-muted/50 ${idx !== mainMenuItems.length - 1 ? "border-b border-border/40" : ""}`}
              >
                <div className="grid size-8 place-items-center rounded-lg bg-muted">
                  <item.icon className="size-4 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-foreground">
                      {item.label}
                    </p>
                    {"version" in item && item.version ? (
                      <BetaBadge
                        enabled={true}
                        className="h-5 rounded-md px-1.5 text-[10px] uppercase"
                      />
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {item.description}
                  </p>
                </div>
                <ArrowRight className="size-3.5 text-muted-foreground/50" />
              </div>
            </Link>
          );
        })}
      </div>
      <div className="overflow-hidden rounded-xl border border-border/60 bg-card">
        {secondaryMenuItems.map((item, idx) => (
          <Link key={item.label} to={item.href} className="block">
            <div
              className={`flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-muted/50 ${idx !== secondaryMenuItems.length - 1 ? "border-b border-border/40" : ""}`}
            >
              <div className="grid size-8 place-items-center rounded-lg bg-muted">
                <item.icon className="size-4 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-foreground">
                    {item.label}
                  </p>
                  {"version" in item && item.version ? (
                    <BetaBadge
                      enabled={true}
                      className="h-5 rounded-md px-1.5 text-[10px] uppercase"
                    />
                  ) : null}
                </div>
                <p className="text-xs text-muted-foreground">
                  {item.description}
                </p>
              </div>
              <ArrowRight className="size-3.5 text-muted-foreground/50" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
