import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function SkeletonForm({ fields = 4 }: { fields?: number | number[] }) {
  if (Array.isArray(fields))
    return (
      <div className="space-y-4">
        {fields.map((count, index) => (
          <Card key={index}>
            <CardContent className="space-y-4">
              <Skeleton className="h-5 w-40" />
              {Array.from({ length: count }, (_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </CardContent>
          </Card>
        ))}
        <Skeleton className="ml-auto h-9 w-full sm:w-56" />
      </div>
    );
  return (
    <Card>
      <CardContent className="space-y-4">
        {Array.from({ length: fields }).map((_, i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-full" />
          </div>
        ))}
        <Skeleton className="h-8 w-32" />
      </CardContent>
    </Card>
  );
}
