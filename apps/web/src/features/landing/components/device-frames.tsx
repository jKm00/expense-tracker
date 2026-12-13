import { cn } from "@/lib/utils";

/** Size of the phone frame. Height follows the screenshot ratio (393x852). */
export const PHONE_SIZE_CLASS =
  "aspect-[393/852] w-[min(17.5rem,calc((100svh-9rem)*0.4613))]";

/** Size of the monitor screen. Width follows the screenshot ratio (16:10). */
export const MONITOR_SIZE_CLASS =
  "aspect-[16/10] w-[min(64rem,88vw,calc((100svh-23rem)*1.6))]";

export function PhoneFrame({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative rounded-[2.6rem] bg-[#16181a] p-[0.6rem] shadow-[0_40px_80px_-30px_rgba(0,0,0,.8),inset_0_0_0_1px_rgba(255,255,255,.12)]",
        PHONE_SIZE_CLASS,
        className,
      )}
    >
      <div className="relative h-full w-full overflow-hidden rounded-[2rem] bg-black pt-[30px]">
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className="h-full w-full object-cover object-top"
        />
        <span className="absolute top-2 left-1/2 h-5 w-[32%] -translate-x-1/2 rounded-full bg-black" />
      </div>
    </div>
  );
}

export function MonitorFrame({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center", className)}>
      <div
        className={cn(
          "relative rounded-[1.1rem] bg-[#16181a] p-[0.6rem] shadow-[0_40px_80px_-30px_rgba(0,0,0,.8),inset_0_0_0_1px_rgba(255,255,255,.12)]",
          MONITOR_SIZE_CLASS,
        )}
      >
        <div className="h-full w-full overflow-hidden rounded-[0.6rem] bg-black">
          <img
            src={src}
            alt={alt}
            loading="lazy"
            className="h-full w-full object-cover object-top"
          />
        </div>
      </div>
      <MonitorStand className="w-[22%]" />
    </div>
  );
}

export function MonitorStand({
  className,
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div className={cn("flex flex-col items-center", className)} style={style}>
      <div className="h-10 w-[38%] bg-gradient-to-b from-[#0e0f10] to-[#1d2022]" />
      <div className="h-2.5 w-full rounded-t-md rounded-b-sm bg-[#1d2022] shadow-[inset_0_1px_0_rgba(255,255,255,.1)]" />
    </div>
  );
}
