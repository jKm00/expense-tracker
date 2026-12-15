import { createFileRoute } from "@tanstack/react-router";
import { MousePointer2, Package } from "lucide-react";
import { useContext } from "react";
import { CatalogWide } from "./route";

export const Route = createFileRoute("/_app/dashboard/products/")({
  component: ProductPlaceholder,
});

function ProductPlaceholder() {
  const wide = useContext(CatalogWide);
  if (!wide) return null;

  return (
    <section className="flex flex-auto flex-col items-center justify-center overflow-hidden rounded-xl border bg-card/30 px-6 py-10 text-center">
      <div
        aria-hidden
        className="pointer-events-none relative mb-8 grid w-52 gap-2"
      >
        <div className="absolute -inset-x-32 -inset-y-20 bg-[radial-gradient(currentColor_1px,transparent_1px)] bg-size-[16px_16px] text-primary/20 mask-radial-from-10% mask-radial-to-70%" />
        {[-1, 0, 1].map((position) => (
          <div
            key={position}
            className={`relative flex items-center gap-3 rounded-xl border bg-card px-3 py-2.5 ${
              position === 0
                ? "z-10 scale-110 -rotate-3 border-primary/50 text-primary shadow-lg shadow-primary/10"
                : "scale-95 text-muted-foreground opacity-40"
            }`}
          >
            <div className="grid size-8 place-items-center rounded-lg bg-current/10">
              <Package className="size-4" />
            </div>
            <div className="space-y-2">
              <div
                className={`h-1.5 rounded-full bg-current/60 ${position === 1 ? "w-16" : "w-24"}`}
              />
              <div className="h-1.5 w-12 rounded-full bg-current/25" />
            </div>
            {position === 0 && (
              <MousePointer2 className="absolute -bottom-3 right-4 size-8 rotate-12 fill-primary stroke-background drop-shadow-md" />
            )}
          </div>
        ))}
      </div>
      <h2 className="text-xl font-semibold tracking-tight">Select a product</h2>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
        Click a product on the left to see purchase stats or edit its name, tags
        and aliases.
      </p>
    </section>
  );
}
