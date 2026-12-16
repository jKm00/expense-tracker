import { Skeleton } from "@/components/ui/skeleton";
import {
  PageHeader,
  PageHeaderTitle,
  PageHeaderDescription,
  PageHeaderActions,
} from "@/components/custom/page-header";
import {
  FinancialOverview,
  FinancialOverviewSkeleton,
} from "@/features/analytics/components/financial-overview";
import { CustomizeHomeDialog } from "@/features/home/components/customize-home.dialog";
import { NeedsReview } from "@/features/home/components/needs-review";
import { ShortcutsWidget } from "@/features/home/components/shortcuts-widget";
import { homeQueries } from "@/features/home/home.queries";
import { shortcutQueries } from "@/features/shortcuts/shortcuts.queries";
import { productQueries } from "@/features/products/products.queries";
import { transactionQueries } from "@/features/transactions/transactions.queries";
import { SimpleTransactionForm } from "@/features/transactions/components/simple-transaction.form";
import { useAuth } from "@/features/auth/auth.provider";
import { YearInReviewBanner } from "@/features/year-in-review/components/year-in-review-banner";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
const MonthlySpending = lazy(
  () => import("@/features/home/components/monthly-spending"),
);

export const Route = createFileRoute("/_app/dashboard/")({
  loader: ({ context }) => {
    const now = new Date();
    const widgetOptions = homeQueries.getHomeWidgetsOptions();
    void Promise.all([
      context.queryClient.prefetchQuery(widgetOptions).then(() => {
        const widgets = context.queryClient.getQueryData(
          widgetOptions.queryKey,
        )?.[1];
        for (const widget of widgets ?? []) {
          if (!widget.enabled) continue;
          if (widget.type === "quick_log")
            void context.queryClient.prefetchQuery(
              productQueries.getProductsOptions(),
            );
          else
            void context.queryClient.prefetchQuery(
              shortcutQueries.getShortcutsOptions(),
            );
        }
      }),
      context.queryClient.prefetchQuery(
        transactionQueries.getTransactionsNeedingReviewOptions(),
      ),
      context.queryClient.prefetchQuery(
        transactionQueries.getTransactionsOptions(
          now.getFullYear(),
          now.getMonth(),
        ),
      ),
    ]);
  },
  component: RouteComponent,
});

function RouteComponent() {
  const { user } = useAuth();
  const firstName = user?.name?.split(" ")[0] || "there";

  return (
    <div className="@container/home mx-auto max-w-[1840px]">
      <div className="mx-auto max-w-4xl space-y-6 @min-[1100px]/home:max-w-none">
        <PageHeader>
          <PageHeaderTitle>Hey, {firstName}</PageHeaderTitle>
          <PageHeaderDescription>
            <span className="@min-[1100px]/home:hidden">
              Your month at a glance.
            </span>
            <span className="hidden @min-[1100px]/home:inline">
              {new Date().toLocaleDateString("en-GB", {
                month: "long",
                year: "numeric",
              })}
            </span>
          </PageHeaderDescription>
          <PageHeaderActions>
            <Suspense fallback={<Skeleton className="size-8 rounded-md" />}>
              <CustomizeHomeDialog />
            </Suspense>
          </PageHeaderActions>
        </PageHeader>

        <YearInReviewBanner />

        <Suspense fallback={<Skeleton className="h-12 rounded-xl" />}>
          <NeedsReview />
        </Suspense>

        <Suspense fallback={<FinancialOverviewSkeleton />}>
          <FinancialOverviewSection />
        </Suspense>

        <Suspense fallback={<Skeleton className="h-48 w-full rounded-xl" />}>
          <HomeWidgets />
        </Suspense>
      </div>
    </div>
  );
}

function FinancialOverviewSection() {
  const now = new Date();

  const {
    data: [error, transactions],
  } = useSuspenseQuery(
    transactionQueries.getTransactionsOptions(
      now.getFullYear(),
      now.getMonth(),
    ),
  );

  if (error) return <UnexpectedError />;
  return (
    <FinancialOverview transactions={transactions}>
      <SpendingPanel transactions={transactions} today={now} />
    </FinancialOverview>
  );
}

// Only the first visit needs to wait for visibility. Transaction data stays in TanStack Query.
let spendingPanelSeen = false;

function SpendingPanel(props: React.ComponentProps<typeof MonthlySpending>) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(spendingPanelSeen);
  useEffect(() => {
    if (visible) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        spendingPanelSeen = true;
        setVisible(true);
      }
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [visible]);
  const loading = <Skeleton className="h-64 rounded-lg" />;
  return (
    <div ref={ref} className="hidden @min-[1100px]/home:block">
      <Suspense fallback={loading}>
        {visible ? <MonthlySpending {...props} /> : loading}
      </Suspense>
    </div>
  );
}

function HomeWidgets() {
  const {
    data: [error, widgets],
  } = useSuspenseQuery(homeQueries.getHomeWidgetsOptions());

  if (error) return <UnexpectedError />;
  const enabled = widgets.filter((widget) => widget.enabled);
  if (!enabled.length) return null;
  return (
    <div className="grid gap-6 @min-[1100px]/home:grid-cols-2 @min-[1100px]/home:[&>*:last-child:nth-child(odd)]:col-span-2">
      {enabled.map((widget) => (
        <Suspense
          key={widget.type}
          fallback={<Skeleton className="h-72 rounded-xl" />}
        >
          {widget.type === "quick_log" ? (
            <QuickLogWidget />
          ) : (
            <ShortcutsWidget />
          )}
        </Suspense>
      ))}
    </div>
  );
}

function QuickLogWidget() {
  const {
    data: [error, products],
  } = useSuspenseQuery(productQueries.getProductsOptions());

  if (error) return <UnexpectedError />;
  return <SimpleTransactionForm products={products || []} />;
}
