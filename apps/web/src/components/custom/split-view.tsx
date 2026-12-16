import { Outlet, useNavigate } from "@tanstack/react-router";
import { MousePointer2, type LucideIcon } from "lucide-react";
import {
  Suspense,
  useEffect,
  useRef,
  useLayoutEffect,
  type ReactNode,
} from "react";
import { SkeletonCard } from "./skeletons/skeleton-card";

export function SplitView({
  selectedId,
  creating = false,
  to,
  header,
  overview,
  overviewLabel,
  children,
}: {
  selectedId?: string;
  creating?: boolean;
  to:
    | "/dashboard/scans"
    | "/dashboard/products"
    | "/dashboard/transactions"
    | "/dashboard/recurring"
    | "/dashboard/tags"
    | "/dashboard/shortcuts"
    | "/dashboard/stores";
  header: ReactNode;
  overview: ReactNode;
  overviewLabel: string;
  children: ReactNode;
}) {
  const sidebar = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!selectedId) return;
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.key !== "Escape" ||
        !sidebar.current?.getClientRects().length ||
        event.defaultPrevented ||
        document.querySelector('[role="dialog"], [role="alertdialog"]') ||
        (event.target instanceof HTMLElement &&
          event.target.closest("input, textarea, [contenteditable]"))
      )
        return;
      void navigate({
        to,
        search: to === "/dashboard/stores" ? {} : true,
        resetScroll: false,
      });
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedId, navigate, to]);

  // List links preserve scroll in split mode. A stacked detail replaces the page.
  useLayoutEffect(() => {
    if (selectedId && sidebar.current?.getClientRects().length === 0) {
      window.scrollTo(0, 0);
    }
  }, [selectedId]);

  // Fill the space below the header until the list sticks to the viewport.
  useLayoutEffect(() => {
    const node = sidebar.current;
    if (!node) return;
    function fitSidebar() {
      if (!node || getComputedStyle(node).position !== "sticky") return;
      node.style.setProperty(
        "--sidebar-top",
        `${node.getBoundingClientRect().top}px`,
      );
    }
    fitSidebar();
    const observer = new ResizeObserver(fitSidebar);
    observer.observe(node);
    window.addEventListener("scroll", fitSidebar, { passive: true });
    window.addEventListener("resize", fitSidebar);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", fitSidebar);
      window.removeEventListener("resize", fitSidebar);
    };
  }, [creating]);

  if (creating)
    return (
      <div className="mx-auto max-w-4xl">
        <Outlet />
      </div>
    );
  const detail = selectedId && to !== "/dashboard/stores";
  const desktopOverview =
    to === "/dashboard/stores" || to === "/dashboard/shortcuts";
  return (
    <div className="@container/workspace mx-auto max-w-[1840px]">
      <div className="mx-auto grid min-w-0 gap-6 stacked:max-w-4xl split:min-h-[calc(100dvh-4rem)] split:grid-cols-[minmax(420px,36%)_minmax(0,1fr)] split:grid-rows-[auto_auto_1fr] split:gap-x-8">
        <div
          className={
            detail ? "stacked:hidden split:col-span-2" : "split:col-span-2"
          }
        >
          {header}
        </div>
        <div
          ref={sidebar}
          onKeyDown={(event) => {
            if (
              !["ArrowDown", "ArrowUp"].includes(event.key) ||
              getComputedStyle(event.currentTarget).position !== "sticky"
            )
              return;
            const rows = Array.from(
              event.currentTarget.querySelectorAll<HTMLAnchorElement>(
                "a[data-split-row]",
              ),
            );
            const index = rows.indexOf(event.target as HTMLAnchorElement);
            if (index < 0) return;
            event.preventDefault();
            const next = rows[index + (event.key === "ArrowDown" ? 1 : -1)];
            next?.focus();
            next?.click();
          }}
          className={`min-w-0 split:sticky split:top-4 split:col-start-1 split:row-start-2 split:row-span-2 split:h-0 split:self-start ${detail ? "stacked:hidden" : "stacked:contents"}`}
        >
          <div
            className={`split:h-[calc(100dvh-var(--sidebar-top,8rem)-2rem)] ${detail ? "" : "stacked:contents"}`}
          >
            {children}
          </div>
        </div>
        <section
          aria-label={overviewLabel}
          className={`@container min-w-0 space-y-4 split:mx-1 split:col-start-2 split:row-start-2 split:border-b split:pb-8 ${detail || desktopOverview ? "stacked:hidden" : ""}`}
        >
          <Suspense
            fallback={
              <div className="grid gap-3 @xl:grid-cols-3 @max-xl:[&>:not(:first-child)]:hidden">
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </div>
            }
          >
            {overview}
          </Suspense>
        </section>
        <div
          key={selectedId ?? "overview"}
          className={`min-w-0 split:col-start-2 split:row-start-3 split:mx-1 split:mt-2 split:flex split:min-h-64 split:flex-col ${detail ? "" : "stacked:hidden"}`}
        >
          <Outlet />
        </div>
      </div>
    </div>
  );
}

export function SplitPlaceholder({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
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
              <Icon className="size-4" />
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
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
        {children}
      </p>
    </section>
  );
}
