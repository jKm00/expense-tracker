import { useSyncExternalStore } from "react";

/** Whether `query` matches. False during SSR and hydration, then follows the viewport. */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Below Tailwind's `md` breakpoint. */
export function useIsMobile() {
  return useMediaQuery("(max-width: 767px)");
}
