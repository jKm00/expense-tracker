import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

const WideLayout = createContext(false);
const wideThreshold = 1100;

// The app shell stays mounted across navigations. Measure its content box, not
// the viewport, so sidebar and padding changes use the same breakpoint as CSS.
export function LayoutWidthProvider({ children }: { children: ReactNode }) {
  const container = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(false);

  useLayoutEffect(() => {
    const node = container.current!;
    setWide(node.getBoundingClientRect().width >= wideThreshold);
    const observer = new ResizeObserver(([entry]) => {
      setWide(entry.contentRect.width >= wideThreshold);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={container}>
      <WideLayout.Provider value={wide}>{children}</WideLayout.Provider>
    </div>
  );
}

export function useWideLayout() {
  return useContext(WideLayout);
}
