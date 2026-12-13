import { useEffect, useRef } from "react";
import { GemIcon } from "lucide-react";

import { MonitorStand } from "./device-frames";

type Stop = {
  /** Scroll position where this stop's section is centred in the viewport. */
  anchor: number;
  /** Centre of the slot, relative to the viewport, when scrolled to `anchor`. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Resting yaw, turning the phone towards the text beside it. */
  tilt: number;
};

const PHONE_RADIUS = 42;
const MONITOR_RADIUS = 18;
const BEZEL = 10;
/** Gap above the screenshot where a phone's status bar would be. */
const STATUS_BAR = 30;
/** Phone thickness relative to its width. */
const DEPTH_RATIO = 0.085;
const MONITOR_DEPTH = 8;
/** Slices between front and back that draw the phone's edge. */
const EDGE_SLICES = 18;
const TILT = 16;
const PITCH = 5;

const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

/**
 * One device that follows the page on large screens. Every section renders an
 * empty slot (`[data-device-slot]`) where the device should sit; between two
 * sections the device moves to the next slot and flips, swapping the
 * screenshot while its back faces the viewer. The last slot is a monitor: the
 * phone grows into it instead of flipping.
 *
 * Positions are written straight to the DOM on scroll, so React never
 * re-renders while scrolling.
 */
export function ScrollDevice({
  rootRef,
  screens,
}: {
  rootRef: React.RefObject<HTMLElement | null>;
  screens: string[];
}) {
  const layerRef = useRef<HTMLDivElement>(null);
  const deviceRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const imagesRef = useRef<HTMLDivElement>(null);
  const islandRef = useRef<HTMLSpanElement>(null);
  const sheenRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const standRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const layer = layerRef.current;
    if (!root || !layer) return;

    const desktop = window.matchMedia("(min-width: 1024px)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stops: Stop[] = [];
    let frame = 0;

    const measure = () => {
      const slots = root.querySelectorAll<HTMLElement>("[data-device-slot]");
      const maxScroll =
        document.documentElement.scrollHeight - window.innerHeight;
      stops = Array.from(slots).map((slot) => {
        // Centre on the slot's section, or on a smaller block inside it
        // when the section is taller than the viewport.
        const section =
          slot.closest<HTMLElement>("[data-device-focus]") ??
          slot.closest("section") ??
          slot;
        const sectionRect = section.getBoundingClientRect();
        const slotRect = slot.getBoundingClientRect();
        const sectionTop = sectionRect.top + window.scrollY;
        const anchor = clamp(
          // The fixed header covers the top 4rem, so centre below it.
          sectionTop + sectionRect.height / 2 - (window.innerHeight + 64) / 2,
          0,
          maxScroll,
        );
        return {
          anchor,
          x: slotRect.left + slotRect.width / 2,
          y: slotRect.top + window.scrollY + slotRect.height / 2 - anchor,
          w: slotRect.width,
          h: slotRect.height,
          tilt:
            slot.dataset.deviceSlot === "monitor"
              ? 0
              : slotRect.left + slotRect.width / 2 < window.innerWidth / 2
                ? TILT
                : -TILT,
        };
      });
    };

    const render = () => {
      frame = 0;
      if (!desktop.matches || stops.length === 0) return;

      const scroll = window.scrollY;
      const last = stops.length - 1;

      // Find the two stops around the scroll position and how far along we are.
      let from = 0;
      let t = 0;
      let drift = 0;
      if (scroll <= stops[0].anchor) {
        drift = stops[0].anchor - scroll;
      } else if (scroll >= stops[last].anchor) {
        from = last;
        drift = stops[last].anchor - scroll;
      } else {
        while (from < last - 1 && scroll >= stops[from + 1].anchor) from++;
        const a = stops[from];
        const b = stops[from + 1];
        const raw = (scroll - a.anchor) / Math.max(1, b.anchor - a.anchor);
        // Hold still for the first and last quarter so each section can be read.
        t = easeInOut(clamp((raw - 0.25) / 0.5));
      }

      const a = stops[from];
      const b = stops[Math.min(from + 1, last)];
      const toMonitor = from + 1 === last;
      // 0 = phone, 1 = monitor.
      const morph = from === last ? 1 : toMonitor ? t : 0;

      const x = lerp(a.x, b.x, t);
      const y = lerp(a.y, b.y, t) + drift;
      const w = lerp(a.w, b.w, t);
      const h = lerp(a.h, b.h, t);

      const flip = !toMonitor && from !== last && !reducedMotion.matches;
      // Turn the short way round: towards the next tilt, plus a full spin.
      const spin = flip ? 360 * t * Math.sign(b.tilt - a.tilt || 1) : 0;
      const yaw = lerp(a.tilt, b.tilt, t) + spin;
      const pitch = PITCH * (1 - morph);
      const scale = flip ? 1 - 0.1 * Math.sin(Math.PI * t) : 1;
      const depth = lerp(w * DEPTH_RATIO, MONITOR_DEPTH, morph);
      const radius = lerp(PHONE_RADIUS, MONITOR_RADIUS, morph);

      const device = deviceRef.current!;
      device.style.width = `${w}px`;
      device.style.height = `${h}px`;
      device.style.setProperty("--depth", `${depth}px`);
      device.style.setProperty("--radius", `${radius}px`);
      device.style.transform = `translate3d(${x - w / 2}px, ${y - h / 2}px, 0) perspective(1100px) rotateX(${pitch}deg) rotateY(${yaw}deg) scale(${scale})`;

      screenRef.current!.style.borderRadius = `${radius - BEZEL}px`;
      imagesRef.current!.style.top = `${STATUS_BAR * (1 - morph)}px`;
      islandRef.current!.style.opacity = String(1 - morph * 2);
      // Light catches the glass more the further it turns from the viewer.
      const turn = Math.sin((yaw * Math.PI) / 180);
      const sheen = sheenRef.current!;
      sheen.style.opacity = String(0.06 + Math.abs(turn) * 0.18);
      sheen.style.backgroundPosition = `${50 - turn * 60}% 0`;

      // A flip swaps the screenshot while the back faces the viewer; the
      // monitor cross-fades instead.
      const shown = toMonitor ? -1 : t < 0.5 ? from : from + 1;
      imagesRef.current!.querySelectorAll("img").forEach((img, index) => {
        let opacity = index === shown ? 1 : 0;
        if (toMonitor) {
          // The phone shot fades out early: it would zoom as the screen widens.
          opacity =
            index === from ? clamp(1 - t * 2.5) : index === last ? t : 0;
        }
        img.style.opacity = String(opacity);
      });

      const stand = standRef.current!;
      const standWidth = w * 0.22;
      stand.style.width = `${standWidth}px`;
      stand.style.opacity = String(clamp(morph * 1.5 - 0.5));
      stand.style.transform = `translate3d(${x - standWidth / 2}px, ${y + h / 2}px, 0) scaleY(${morph})`;

      const shadow = shadowRef.current!;
      shadow.style.width = `${w}px`;
      shadow.style.opacity = String((1 - morph) * 0.8);
      shadow.style.transform = `translate3d(${x - w / 2}px, ${y + h / 2 + 28}px, 0) scale(${scale * (1 - 0.25 * Math.abs(Math.sin(Math.PI * t)) * (flip ? 1 : 0))}, 1)`;

      const glow = glowRef.current!;
      glow.style.width = `${w * 1.8}px`;
      glow.style.height = `${h * 1.1}px`;
      glow.style.transform = `translate3d(${x - w * 0.9}px, ${y - h * 0.55}px, 0)`;

      layer.dataset.ready = "";
      root.dataset.deviceReady = "";
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };
    const remeasure = () => {
      measure();
      schedule();
    };

    remeasure();
    const observer = new ResizeObserver(remeasure);
    observer.observe(root);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", remeasure);
    desktop.addEventListener("change", remeasure);
    reducedMotion.addEventListener("change", schedule);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", remeasure);
      desktop.removeEventListener("change", remeasure);
      reducedMotion.removeEventListener("change", schedule);
    };
  }, [rootRef]);

  return (
    <div
      ref={layerRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-10 hidden opacity-0 transition-opacity duration-300 data-[ready]:opacity-100 lg:block"
    >
      <div
        ref={glowRef}
        className="absolute top-0 left-0 rounded-full bg-[radial-gradient(closest-side,rgba(243,223,189,.09),rgba(94,224,152,.035)_55%,transparent)] blur-2xl will-change-transform"
      />
      <div
        ref={standRef}
        className="absolute top-0 left-0 origin-top will-change-transform"
      >
        <MonitorStand />
      </div>
      <div
        ref={shadowRef}
        className="absolute top-0 left-0 h-6 rounded-[50%] bg-black blur-xl will-change-transform"
      />
      <div
        ref={deviceRef}
        className="absolute top-0 left-0 will-change-transform [transform-style:preserve-3d]"
      >
        {/* Edge: stacked slices between the front and back faces read as a
            solid, rounded frame when the phone turns. */}
        {Array.from({ length: EDGE_SLICES }, (_, i) => {
          const z = (i + 0.5) / EDGE_SLICES - 0.5;
          const middle = i === Math.floor(EDGE_SLICES / 2);
          return (
            <div
              key={i}
              className="absolute inset-0 rounded-[var(--radius)] bg-[linear-gradient(100deg,#45494d,#2a2d30_30%,#1d1f21_70%,#3c4044)]"
              style={{ transform: `translateZ(calc(var(--depth) * ${z}))` }}
            >
              {middle && <SideButtons />}
            </div>
          );
        })}

        {/* Front: the screen. */}
        <div
          className="absolute inset-0 rounded-[var(--radius)] bg-[#0f1012] shadow-[inset_0_0_0_1px_rgba(255,255,255,.14),inset_0_0_0_3px_rgba(0,0,0,.6)] [backface-visibility:hidden] [transform:translateZ(calc(var(--depth)/2))]"
          style={{ padding: BEZEL }}
        >
          <div
            ref={screenRef}
            className="relative h-full w-full overflow-hidden bg-black"
            style={{ borderRadius: PHONE_RADIUS - BEZEL }}
          >
            <div
              ref={imagesRef}
              className="absolute inset-x-0 bottom-0"
              style={{ top: STATUS_BAR }}
            >
              {screens.map((src, index) => (
                <img
                  key={src}
                  src={src}
                  alt=""
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover object-top"
                  style={{ opacity: index === 0 ? 1 : 0 }}
                />
              ))}
            </div>
            <span
              ref={islandRef}
              className="absolute top-2.5 left-1/2 h-[1.35rem] w-[31%] -translate-x-1/2 rounded-full bg-black"
            />
            <div
              ref={sheenRef}
              className="absolute inset-0 bg-[linear-gradient(115deg,transparent_35%,rgba(255,255,255,.16)_50%,transparent_65%)] bg-[length:250%_100%] opacity-0"
            />
          </div>
        </div>

        {/* Back: shown halfway through a flip. */}
        <div
          className="absolute inset-0 rounded-[var(--radius)] bg-[linear-gradient(150deg,#3a352f,#191714_55%,#2a2621)] shadow-[inset_0_0_0_1px_rgba(255,255,255,.12)] [backface-visibility:hidden] [transform-style:preserve-3d] [transform:translateZ(calc(var(--depth)/-2))_rotateY(180deg)]"
        >
          <div className="absolute top-5 left-5 grid aspect-square w-[40%] grid-cols-2 place-items-center gap-1.5 rounded-[28%] bg-[#2c2925] p-2.5 shadow-[inset_0_0_0_1px_rgba(255,255,255,.1),0_6px_14px_rgba(0,0,0,.5)] [transform:translateZ(3px)]">
            {[0, 1, 2].map((lens) => (
              <span
                key={lens}
                className="aspect-square w-full rounded-full bg-[radial-gradient(circle_at_35%_35%,#3a3f45,#050505_60%)] shadow-[0_0_0_3px_rgba(255,255,255,.05)]"
              />
            ))}
          </div>
          <div className="absolute inset-0 grid place-items-center">
            <span className="grid size-14 place-items-center rounded-2xl bg-[#f3dfbd]/90 text-[#17110a]">
              <GemIcon className="size-6" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Volume and power buttons, poking out of the edge. */
function SideButtons() {
  return (
    <>
      <span className="absolute top-[18%] -left-[3px] h-[5%] w-[3px] rounded-l-sm bg-[#3a3d41]" />
      <span className="absolute top-[26%] -left-[3px] h-[9%] w-[3px] rounded-l-sm bg-[#3a3d41]" />
      <span className="absolute top-[37%] -left-[3px] h-[9%] w-[3px] rounded-l-sm bg-[#3a3d41]" />
      <span className="absolute top-[28%] -right-[3px] h-[13%] w-[3px] rounded-r-sm bg-[#3a3d41]" />
    </>
  );
}
