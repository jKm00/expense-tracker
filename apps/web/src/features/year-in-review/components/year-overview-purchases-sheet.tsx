import { Suspense } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import dayjs from "dayjs";
import { ChevronRight } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import {
  ExpectedError,
  ExpectedErrorMessage,
  ExpectedErrorTitle,
} from "@/components/custom/errors/expected-error";
import { formatAmount } from "@/utils/format";
import { formatMoney } from "@/features/monthly-report/monthly-report.utils";
import {
  YearDetailsItem,
  YearDetailsKind,
  YearItemPurchase,
  YearItemPurchaseLine,
} from "../year-in-review.models";
import { yearInReviewQueries } from "../year-in-review.queries";
import { getYearDetailsItemKey } from "../year-in-review.utils";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** The purchases behind one bar of an item's monthly chart. */
export function YearOverviewPurchasesSheet({
  open,
  onOpenChange,
  side,
  year,
  kind,
  item,
  month,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  side: "right" | "bottom";
  year: number;
  kind: YearDetailsKind;
  item: YearDetailsItem;
  month: number;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={side}
        className={
          side === "bottom"
            ? "max-h-[88svh] gap-0 rounded-t-2xl outline-none"
            : "gap-0 outline-none sm:max-w-md"
        }
      >
        <SheetHeader className="border-b pr-12 text-left">
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
            {MONTHS[month]} {year}
          </p>
          <SheetTitle className="truncate font-heading text-lg">{item.name}</SheetTitle>
          <SheetDescription>
            <span className="font-medium text-foreground tabular-nums">
              {formatMoney(item.monthly[month])}
            </span>{" "}
            spent this month
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
          <Suspense fallback={<PurchaseListSkeleton />}>
            <PurchaseList
              year={year}
              kind={kind}
              itemKey={getYearDetailsItemKey(item)}
              month={month}
              onNavigate={() => onOpenChange(false)}
            />
          </Suspense>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function PurchaseList({
  year,
  kind,
  itemKey,
  month,
  onNavigate,
}: {
  year: number;
  kind: YearDetailsKind;
  itemKey: string;
  month: number;
  onNavigate: () => void;
}) {
  const {
    data: [expectedError, purchases],
    error: unexpectedError,
  } = useSuspenseQuery(
    yearInReviewQueries.getYearItemPurchasesOptions(year, kind, itemKey, month),
  );

  if (unexpectedError) {
    return <UnexpectedError />;
  }

  if (expectedError) {
    let title: string;
    let message: string;

    const reason = expectedError.reason;
    switch (reason) {
      case "YEAR_ITEM_PURCHASES_FUTURE_YEAR":
        title = "This year hasn't started yet";
        message = "There are no purchases to show until the year begins.";
        break;
      case "YEAR_ITEM_PURCHASES_DB_ERROR":
        title = "Couldn't load the purchases";
        message = "Something went wrong while loading your transactions. Please try again!";
        break;
      default:
        title = "Unexpected error";
        message = `Something unexpected happened: ${reason satisfies never}. Please try again!`;
        break;
    }
    return (
      <ExpectedError>
        <ExpectedErrorTitle>{title}</ExpectedErrorTitle>
        <ExpectedErrorMessage>{message}</ExpectedErrorMessage>
      </ExpectedError>
    );
  }

  if (purchases.length === 0) {
    return (
      <p className="px-2 py-8 text-center text-sm text-muted-foreground">
        No purchases this month.
      </p>
    );
  }

  const noun = kind === "stores" ? "visit" : "transaction";
  const countLabel = `${purchases.length} ${purchases.length === 1 ? noun : `${noun}s`}`;

  return (
    <div className="space-y-1">
      <p className="px-2 pb-1 text-xs text-muted-foreground">{countLabel}</p>
      <ul className="space-y-1">
        {purchases.map((purchase) => (
          <li key={purchase.transactionId}>
            <PurchaseGroup purchase={purchase} kind={kind} onNavigate={onNavigate} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One transaction: when and where, its total for the item, and the counted entries. */
function PurchaseGroup({
  purchase,
  kind,
  onNavigate,
}: {
  purchase: YearItemPurchase;
  kind: YearDetailsKind;
  onNavigate: () => void;
}) {
  const date = dayjs(purchase.date).format("ddd D MMM");
  const place = [
    purchase.store ?? "No store",
    purchase.description !== purchase.store ? purchase.description : null,
  ]
    .filter(Boolean)
    .join(" · ");
  // A product page repeats the same name in every transaction, so show its
  // quantity on the total instead of an item list.
  const showItems = kind !== "products";
  const onlyItem = purchase.items.length === 1 ? purchase.items[0] : null;

  return (
    <Link
      to="/dashboard/transactions/$id"
      params={{ id: purchase.transactionId }}
      onClick={onNavigate}
      className="group block rounded-lg px-2 py-2.5 transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex items-center gap-3">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{date}</span>
          <span className="block truncate text-xs text-muted-foreground">{place}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-sm font-medium tabular-nums">
            {formatPrice(purchase.amount)}
          </span>
          {!showItems && onlyItem && onlyItem.quantity !== 1 && (
            <span className="block text-xs text-muted-foreground tabular-nums">
              {formatLinePrice(onlyItem)}
            </span>
          )}
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground/60 transition-colors group-hover:text-muted-foreground" />
      </span>
      {showItems && (
        <span className="mt-2 mr-7 block space-y-1 border-l pl-3">
          {purchase.items.map((item, index) => (
            <span key={index} className="flex items-baseline gap-3 text-xs">
              <span className="min-w-0 flex-1 truncate">{item.name}</span>
              {item.quantity !== 1 && (
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {formatLinePrice(item)}
                </span>
              )}
              <span className="shrink-0 tabular-nums">{formatPrice(item.amount)}</span>
            </span>
          ))}
        </span>
      )}
    </Link>
  );
}

function formatLinePrice(item: YearItemPurchaseLine) {
  return `${formatQuantity(item.quantity)} × ${formatPrice(item.unitPrice)}`;
}

/** Exact price of a single purchase, with øre. */
function formatPrice(value: number) {
  return `${formatAmount(value)} NOK`;
}

function formatQuantity(quantity: number) {
  return Number.isInteger(quantity) ? String(quantity) : formatAmount(quantity);
}

function PurchaseListSkeleton() {
  return (
    <div className="space-y-1" aria-hidden>
      <Skeleton className="mx-2 mb-2 h-3 w-20" />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-2 py-2.5">
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3 w-20" />
          </div>
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}
