import {
  PageHeader,
  PageHeaderTitle,
  PageHeaderDescription,
} from "@/components/custom/page-header";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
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

const sections = [
  {
    title: "Activity",
    items: [
      {
        label: "Shortcuts",
        description: "One-tap transactions",
        href: "/dashboard/shortcuts",
        icon: Zap,
      },
      {
        label: "Scan",
        description: "Upload and review receipts",
        href: "/dashboard/scans",
        icon: FileImage,
      },
    ],
  },
  {
    title: "Organize",
    items: [
      {
        label: "Products",
        description: "Manage your product catalog",
        href: "/dashboard/products",
        icon: Package,
      },
      {
        label: "Tags",
        description: "Organize with categories",
        href: "/dashboard/tags",
        icon: Tag,
      },
      {
        label: "Stores",
        description: "Merge store names",
        href: "/dashboard/stores",
        icon: Store,
      },
      {
        label: "Recurring",
        description: "Track recurring expenses",
        href: "/dashboard/recurring",
        icon: Repeat,
      },
    ],
  },
  {
    title: "Settings",
    items: [
      {
        label: "Integrations",
        description: "Manage import tokens",
        href: "/dashboard/integrations",
        icon: Plug,
      },
      {
        label: "Profile",
        description: "Manage your account",
        href: "/dashboard/profile",
        icon: User,
      },
    ],
  },
] as const;

function RouteComponent() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader>
        <PageHeaderTitle>More</PageHeaderTitle>
        <PageHeaderDescription>
          Additional features and settings
        </PageHeaderDescription>
      </PageHeader>
      {sections.map(({ title, items }) => (
        <section key={title} className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
          <div className="divide-y divide-border/40 overflow-hidden rounded-xl border border-border/60 bg-card">
            {items.map((item) => (
              <Link
                key={item.href}
                to={item.href}
                className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-muted/50"
              >
                <div className="grid size-8 place-items-center rounded-lg bg-muted">
                  <item.icon className="size-4 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">
                    {item.label}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {item.description}
                  </p>
                </div>
                <ArrowRight className="size-3.5 text-muted-foreground/50" />
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
