import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function SkeletonSection({ fields }: { fields: number }) {
  return (
    <CardContent className="space-y-4 not-first:border-t not-first:pt-4">
      <Skeleton className="h-5 w-40" />
      {Array.from({ length: fields }, (_, i) => (
        <Skeleton key={i} className="h-14 w-full" />
      ))}
    </CardContent>
  );
}

export function SkeletonForm({ fields = 4 }: { fields?: number | number[] }) {
  return (
    <Card>
      {(Array.isArray(fields) ? fields : [fields]).map((count, index) => (
        <SkeletonSection key={index} fields={count} />
      ))}
      <CardFooter>
        <Skeleton className="ml-auto h-9 w-full sm:w-56" />
      </CardFooter>
    </Card>
  );
}
