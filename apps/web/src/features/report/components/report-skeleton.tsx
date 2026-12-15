import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ReportLayout } from "./report-layout";

/** Mirrors `Report`'s layout. */
export function ReportSkeleton() {
  return (
    <div aria-hidden>
      <ReportLayout
        headline={
          <Card size="sm">
            <CardContent className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-8 w-48" />
                  <Skeleton className="h-4 w-72 max-w-full" />
                </div>
                <Skeleton className="h-12 w-14 rounded-lg" />
              </div>
              <div className="grid grid-cols-3 gap-2 md:gap-3">
                {Array.from({ length: 3 }, (_, i) => (
                  <div key={i} className="space-y-1.5 rounded-lg border px-2.5 py-2 md:px-3 md:py-2.5">
                    <Skeleton className="h-3 w-12" />
                    <Skeleton className="h-5 w-20" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        }
        insights={<ListCardSkeleton rows={2} />}
        changes={<ListCardSkeleton rows={3} />}
        activity={
          <Card>
            <CardHeader>
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3 w-56 max-w-full" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-[220px] w-full rounded-md md:h-[260px]" />
            </CardContent>
          </Card>
        }
        records={<ListCardSkeleton rows={4} />}
        explorer={<ListCardSkeleton rows={5} />}
      />
    </div>
  );
}

function ListCardSkeleton({ rows }: { rows: number }) {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-3 w-48" />
      </CardHeader>
      <CardContent className="space-y-4">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="size-8 shrink-0 rounded-lg" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-1/2" />
              <Skeleton className="h-3 w-3/4" />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
