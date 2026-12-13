import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Mirrors `MonthlyReport`'s layout. */
export function MonthlyReportSkeleton() {
  return (
    <div className="@container/report space-y-4">
      <Card>
        <CardContent className="grid gap-6 @3xl/report:grid-cols-[minmax(0,1fr)_17rem]">
          <div className="space-y-5">
            <div className="space-y-2">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-8 w-80 max-w-full" />
              <Skeleton className="h-4 w-96 max-w-full" />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="space-y-1.5 rounded-lg border px-3 py-2.5">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-6 w-28" />
                  <Skeleton className="h-3 w-24" />
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-3 border-t pt-5 @3xl/report:border-t-0 @3xl/report:border-l @3xl/report:pt-0 @3xl/report:pl-6">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-9 w-20" />
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-full" />
          </div>
        </CardContent>
      </Card>
      <div className="grid items-start gap-4 @4xl/report:grid-cols-2">
        <ListCardSkeleton rows={5} />
        <ListCardSkeleton rows={3} />
      </div>
      <ListCardSkeleton rows={4} />
      <Card>
        <CardHeader>
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3 w-56" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[220px] w-full rounded-md" />
        </CardContent>
      </Card>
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
