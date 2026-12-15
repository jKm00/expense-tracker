import { Outlet, useNavigate } from "@tanstack/react-router";
import { MousePointer2, type LucideIcon } from "lucide-react";
import {
  createContext,
  Suspense,
  useContext,
  useEffect,
  useRef,
  useState,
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
    | "/dashboard/products"
    | "/dashboard/transactions"
    | "/dashboard/recurring"
    | "/dashboard/tags"
    | "/dashboard/shortcuts"
    | "/dashboard/stores";
  header: ReactNode;
  overview: ReactNode;
  overviewLabel: string;
  children: (wide: boolean) => ReactNode;
}) {
  const container = useRef<HTMLDivElement>(null);

  const [wide, setWide] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const node = container.current!;
    const observer = new ResizeObserver(([entry]) =>
      setWide(entry.contentRect.width >= 1100),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!wide || !selectedId) return;
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.key !== "Escape" ||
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
  }, [wide, selectedId, navigate, to]);

  const showList =
    !creating && (wide || !selectedId || to === "/dashboard/stores");
  return (
    <div ref={container} className="mx-auto max-w-[1840px]">
      <div
        className={
          wide && !creating
            ? "flex min-h-[calc(100dvh-4rem)] flex-col gap-6"
            : "mx-auto max-w-4xl space-y-6"
        }
      >
        {showList && header}
        <div
          className={
            wide && !creating
              ? "grid flex-1 grid-cols-[minmax(420px,36%)_minmax(0,1fr)] gap-8"
              : undefined
          }
        >
          {showList && (
            <SplitSidebar wide={wide}>{children(wide)}</SplitSidebar>
          )}
          <div
            className={
              wide && !creating ? "flex min-w-0 flex-col gap-8 px-1" : undefined
            }
          >
            {wide && !creating && (
              <section
                aria-label={overviewLabel}
                className="@container shrink-0 space-y-4 border-b pb-8"
              >
                <Suspense
                  fallback={
                    <div className="grid grid-cols-3 gap-3">
                      <SkeletonCard />
                      <SkeletonCard />
                      <SkeletonCard />
                    </div>
                  }
                >
                  {overview}
                </Suspense>
              </section>
            )}
            <div
              key={selectedId ?? "overview"}
              className={
                wide && !creating
                  ? "flex min-h-64 flex-auto flex-col"
                  : undefined
              }
            >
              <SplitWide.Provider value={wide}>
                <Outlet />
              </SplitWide.Provider>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export const SplitWide = createContext(false);

function SplitSidebar({
  wide,
  children,
}: {
  wide: boolean;
  children: ReactNode;
}) {
  const sidebar = useRef<HTMLDivElement>(null);

  // Fill the space below the header until the list sticks to the viewport.
  useEffect(() => {
    const node = sidebar.current;
    if (!wide || !node) return;
    function fitSidebar() {
      if (!node) return;
      node.style.setProperty(
        "--sidebar-top",
        `${node.getBoundingClientRect().top}px`,
      );
    }
    fitSidebar();
    window.addEventListener("scroll", fitSidebar, { passive: true });
    window.addEventListener("resize", fitSidebar);
    return () => {
      window.removeEventListener("scroll", fitSidebar);
      window.removeEventListener("resize", fitSidebar);
    };
  }, [wide]);

  return (
    <div
      ref={sidebar}
      onKeyDown={(event) => {
        if (!wide || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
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
      className={wide ? "sticky top-4 h-0 min-w-0 self-start" : undefined}
    >
      <div
        className={
          wide ? "h-[calc(100dvh-var(--sidebar-top,8rem)-2rem)]" : undefined
        }
      >
        {children}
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
  const wide = useContext(SplitWide);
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
