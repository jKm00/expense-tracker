import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import dayjs from "dayjs";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, RotateCcw, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatAmountNoDecimals } from "@/utils/format";
import { YearInReview } from "../year-in-review.models";

const SLIDE_DURATION_MS = 7000;
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
];

type Slide = { key: string; background: string; content: ReactNode };

export function YearInReviewStory({ review }: { review: YearInReview }) {
  const slides = buildSlides(review);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const isLast = index === slides.length - 1;
  const rootRef = useRef<HTMLDivElement>(null);

  const next = useCallback(
    () => setIndex((i) => Math.min(i + 1, slides.length - 1)),
    [slides.length],
  );
  const prev = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), []);

  useEffect(() => {
    if (paused || isLast) return;
    const timer = setTimeout(next, SLIDE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [index, paused, isLast, next]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      // The app layout mounts pages twice (desktop + mobile); only react in the visible one.
      if (!rootRef.current?.getClientRects().length) return;
      if (event.key === "ArrowRight") next();
      if (event.key === "ArrowLeft") prev();
      if (event.key === " ") {
        event.preventDefault();
        setPaused((p) => !p);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev]);

  const slide = slides[index];

  return (
    <div ref={rootRef} className="fixed inset-0 z-50 flex items-center justify-center bg-black">
      <div
        className={cn(
          "relative flex h-full w-full flex-col overflow-hidden text-white transition-colors duration-700 sm:h-[min(92vh,820px)] sm:max-w-[460px] sm:rounded-3xl",
          slide.background,
        )}
      >
        {/* Progress bars */}
        <div className="absolute inset-x-0 top-0 z-20 flex gap-1 px-3 pt-3">
          {slides.map((s, i) => (
            <div key={s.key} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
              <div
                key={i === index ? `active-${index}` : undefined}
                className="h-full rounded-full bg-white"
                style={
                  i < index
                    ? { width: "100%" }
                    : i > index
                      ? { width: "0%" }
                      : isLast
                        ? { width: "100%" }
                        : {
                            animation: `yir-progress ${SLIDE_DURATION_MS}ms linear forwards`,
                            animationPlayState: paused ? "paused" : "running",
                          }
                }
              />
            </div>
          ))}
        </div>

        {/* Controls */}
        <div className="absolute inset-x-0 top-6 z-20 flex items-center justify-between px-4">
          <span className="text-xs font-semibold tracking-widest uppercase opacity-80">
            {review.year} Wrapped
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="grid size-9 place-items-center rounded-full hover:bg-white/15"
              aria-label={paused ? "Play" : "Pause"}
            >
              {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
            </button>
            <Link
              to="/dashboard"
              className="grid size-9 place-items-center rounded-full hover:bg-white/15"
              aria-label="Close"
            >
              <X className="size-5" />
            </Link>
          </div>
        </div>

        {/* Tap zones */}
        <button
          type="button"
          aria-label="Previous"
          onClick={prev}
          className="absolute inset-y-0 left-0 z-10 w-1/3 cursor-w-resize outline-none"
        />
        <button
          type="button"
          aria-label="Next"
          onClick={next}
          className="absolute inset-y-0 right-0 z-10 w-2/3 cursor-e-resize outline-none"
        />

        <div
          key={slide.key}
          className="relative flex flex-1 flex-col justify-center px-7 pt-20 pb-12"
        >
          {slide.content}
        </div>

        {isLast ? (
          <div className="relative z-20 flex flex-col items-center gap-3 px-7 pb-8">
            <Link
              to="/dashboard/analytics"
              search={{ period: "year", year: review.year }}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-black hover:bg-white/90"
            >
              See all the details <ArrowRight className="size-4" />
            </Link>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setIndex(0)}
                className="flex items-center gap-2 rounded-full border border-white/40 px-5 py-2.5 text-sm font-semibold hover:bg-white/10"
              >
                <RotateCcw className="size-4" /> Replay
              </button>
              <Link
                to="/dashboard"
                className="rounded-full border border-white/40 px-5 py-2.5 text-sm font-semibold hover:bg-white/10"
              >
                Done
              </Link>
            </div>
          </div>
        ) : null}

        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-0 hidden justify-between px-3 opacity-40 sm:flex">
          <ChevronLeft className="size-5" />
          <ChevronRight className="size-5" />
        </div>
      </div>

      <style>{`
        @keyframes yir-progress { from { width: 0% } to { width: 100% } }
        @keyframes yir-grow-y { from { transform: scaleY(0) } to { transform: scaleY(1) } }
        @keyframes yir-grow-x { from { transform: scaleX(0) } to { transform: scaleX(1) } }
      `}</style>
    </div>
  );
}

/* ---------- slide building ---------- */

function buildSlides(r: YearInReview): Slide[] {
  const slides: Slide[] = [];
  const add = (key: string, background: string, content: ReactNode) =>
    slides.push({ key, background, content });

  add(
    "intro",
    "bg-gradient-to-br from-fuchsia-600 via-purple-700 to-indigo-900",
    <>
      <Reveal delay={0}>
        <p className="text-lg font-medium opacity-80">Hey you.</p>
      </Reveal>
      <Reveal delay={300}>
        <h1 className="mt-3 text-6xl leading-[0.95] font-black tracking-tight">
          Your {r.year}
          <br />
          in money.
        </h1>
      </Reveal>
      <Reveal delay={900}>
        <p className="mt-6 text-lg opacity-90">
          {r.transactionCount > 0
            ? `${r.transactionCount} transactions later, let's see what happened.`
            : "Hmm, looks like it was a quiet year. Let's take a look anyway."}
        </p>
      </Reveal>
    </>,
  );

  if (r.transactionCount === 0) {
    add("personality", "bg-gradient-to-br from-zinc-700 to-zinc-950", <Personality r={r} />);
    return slides;
  }

  add(
    "total",
    "bg-gradient-to-br from-emerald-500 via-teal-600 to-cyan-900",
    <>
      <Reveal delay={0}>
        <p className="text-xl font-medium">This year you spent</p>
      </Reveal>
      <Reveal delay={400}>
        <p className="mt-2 text-7xl font-black tracking-tight tabular-nums">
          <CountUp value={r.totalExpenses} />
        </p>
      </Reveal>
      <Reveal delay={1200}>
        <div className="mt-8 grid grid-cols-2 gap-3">
          <StatBox label="Days with spending" value={r.activeDays} />
          <StatBox label="Items bought" value={formatAmountNoDecimals(r.itemsBought)} />
        </div>
      </Reveal>
    </>,
  );

  if (r.topMonth) {
    const max = r.topMonth.expenses;
    add(
      "months",
      "bg-gradient-to-br from-orange-500 via-rose-600 to-pink-900",
      <>
        <Reveal delay={0}>
          <p className="text-xl font-medium">Your biggest month was</p>
          <p className="mt-1 text-5xl font-black tracking-tight">{MONTHS[r.topMonth.month]}</p>
          <p className="mt-2 opacity-90">
            {formatAmountNoDecimals(r.topMonth.expenses)} out the door.
          </p>
        </Reveal>
        <Reveal delay={600}>
          <div className="mt-10 flex h-40 items-end gap-1.5">
            {r.monthly.map((m) => (
              <div key={m.month} className="flex h-full flex-1 flex-col items-center gap-1.5">
                <div className="flex w-full flex-1 items-end">
                <div
                  className={cn(
                    "w-full origin-bottom rounded-t-md [animation:yir-grow-y_700ms_ease-out_both]",
                    m.month === r.topMonth?.month ? "bg-white" : "bg-white/35",
                  )}
                  style={{
                    height: `${Math.max((m.expenses / max) * 100, 2)}%`,
                    animationDelay: `${700 + m.month * 60}ms`,
                  }}
                />
                </div>
                <span className="text-[10px] font-semibold opacity-70">
                  {MONTHS[m.month][0]}
                </span>
              </div>
            ))}
          </div>
        </Reveal>
        {r.quietestMonth ? (
          <Reveal delay={1600}>
            <p className="mt-6 text-sm opacity-80">
              {MONTHS[r.quietestMonth.month]} was your quietest at{" "}
              {formatAmountNoDecimals(r.quietestMonth.expenses)}.
            </p>
          </Reveal>
        ) : null}
      </>,
    );
  }

  if (r.topProducts.length > 0) {
    add(
      "products",
      "bg-gradient-to-br from-sky-500 via-blue-700 to-indigo-950",
      <>
        <Reveal delay={0}>
          <p className="text-xl font-medium">Where your money went</p>
          <h2 className="mt-1 text-4xl font-black tracking-tight">Top products</h2>
        </Reveal>
        <RankedList items={r.topProducts} delay={500} />
      </>,
    );
  }

  if (r.mostBoughtProduct && r.mostBoughtProduct.count > 1) {
    add(
      "most-bought",
      "bg-gradient-to-br from-lime-400 via-green-600 to-emerald-950",
      <>
        <Reveal delay={0}>
          <p className="text-xl font-medium">You just couldn't stop buying</p>
        </Reveal>
        <Reveal delay={500}>
          <p className="mt-3 text-6xl leading-none font-black tracking-tight break-words">
            {r.mostBoughtProduct.name}
          </p>
        </Reveal>
        <Reveal delay={1100}>
          <p className="mt-6 text-2xl">
            <span className="font-black">{r.mostBoughtProduct.count}</span> times this year.
          </p>
          <p className="mt-1 opacity-80">
            That's {formatAmountNoDecimals(r.mostBoughtProduct.amount)} worth.
          </p>
        </Reveal>
      </>,
    );
  }

  if (r.topStores.length > 0) {
    const [first] = r.topStores;
    add(
      "stores",
      "bg-gradient-to-br from-amber-400 via-orange-600 to-red-900",
      <>
        <Reveal delay={0}>
          <p className="text-xl font-medium">Your go-to spot</p>
          <p className="mt-1 text-5xl font-black tracking-tight break-words">{first.name}</p>
          <p className="mt-2 opacity-90">
            {first.count} {first.count === 1 ? "visit" : "visits"} ·{" "}
            {formatAmountNoDecimals(first.amount)}
          </p>
        </Reveal>
        {r.topStores.length > 1 ? (
          <RankedList items={r.topStores.slice(1)} delay={700} startRank={2} showCount />
        ) : null}
      </>,
    );
  }

  if (r.topTags.length > 0) {
    const total = r.topTags.reduce((sum, t) => sum + t.amount, 0);
    add(
      "tags",
      "bg-gradient-to-br from-violet-500 via-purple-700 to-slate-950",
      <>
        <Reveal delay={0}>
          <p className="text-xl font-medium">By category</p>
          <h2 className="mt-1 text-4xl font-black tracking-tight">
            {r.topTags[0].name} ruled
          </h2>
        </Reveal>
        <div className="mt-8 space-y-4">
          {r.topTags.map((tag, i) => (
            <Reveal key={tag.name} delay={500 + i * 150}>
              <div className="flex justify-between text-sm font-semibold">
                <span>{tag.name}</span>
                <span className="tabular-nums opacity-80">
                  {formatAmountNoDecimals(tag.amount)}
                </span>
              </div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full origin-left rounded-full bg-white [animation:yir-grow-x_1000ms_ease-out_both]"
                  style={{
                    width: `${(tag.amount / total) * 100}%`,
                    animationDelay: `${700 + i * 150}ms`,
                  }}
                />
              </div>
            </Reveal>
          ))}
        </div>
      </>,
    );
  }

  if (r.biggestTransaction) {
    add(
      "splurge",
      "bg-gradient-to-br from-red-500 via-rose-700 to-zinc-950",
      <>
        <Reveal delay={0}>
          <p className="text-xl font-medium">Biggest splurge</p>
        </Reveal>
        <Reveal delay={400}>
          <p className="mt-2 text-6xl font-black tracking-tight tabular-nums">
            {formatAmountNoDecimals(r.biggestTransaction.amount)}
          </p>
          <p className="mt-2 text-lg">
            at <span className="font-bold">{r.biggestTransaction.store}</span> on{" "}
            {dayjs(r.biggestTransaction.date).format("MMMM D")}.
          </p>
        </Reveal>
        {r.biggestDay ? (
          <Reveal delay={1200}>
            <div className="mt-10 rounded-2xl bg-black/25 p-5">
              <p className="text-sm opacity-80">Most expensive day</p>
              <p className="mt-1 text-2xl font-bold">
                {dayjs(r.biggestDay.date).format("dddd, MMMM D")}
              </p>
              <p className="text-lg tabular-nums opacity-90">
                {formatAmountNoDecimals(r.biggestDay.amount)}
              </p>
            </div>
          </Reveal>
        ) : null}
      </>,
    );
  }

  add(
    "habits",
    "bg-gradient-to-br from-cyan-400 via-sky-700 to-slate-950",
    <>
      <Reveal delay={0}>
        <h2 className="text-4xl font-black tracking-tight">Your habits</h2>
      </Reveal>
      {r.busiestWeekday ? (
        <Reveal delay={500}>
          <p className="mt-8 text-lg opacity-90">You shopped most on</p>
          <p className="text-5xl font-black tracking-tight">
            {WEEKDAYS[r.busiestWeekday.weekday]}s
          </p>
        </Reveal>
      ) : null}
      <Reveal delay={1200}>
        <p className="mt-8 text-lg opacity-90">Longest no-spend streak</p>
        <p className="text-5xl font-black tracking-tight">
          {r.longestNoSpendStreak} {r.longestNoSpendStreak === 1 ? "day" : "days"}
        </p>
        <p className="mt-1 text-sm opacity-80">
          {r.longestNoSpendStreak >= 14
            ? "Impressive self-control."
            : r.longestNoSpendStreak >= 5
              ? "Not bad at all."
              : "Your wallet never got a break."}
        </p>
      </Reveal>
    </>,
  );

  if (r.totalIncome > 0) {
    const positive = r.netBalance >= 0;
    add(
      "savings",
      positive
        ? "bg-gradient-to-br from-emerald-400 via-green-700 to-zinc-950"
        : "bg-gradient-to-br from-rose-500 via-red-800 to-zinc-950",
      <>
        <Reveal delay={0}>
          <p className="text-xl font-medium">Money in: {formatAmountNoDecimals(r.totalIncome)}</p>
          <p className="text-xl font-medium opacity-80">
            Money out: {formatAmountNoDecimals(r.totalExpenses)}
          </p>
        </Reveal>
        <Reveal delay={700}>
          <p className="mt-8 text-lg">{positive ? "You kept" : "You overspent by"}</p>
          <p className="text-6xl font-black tracking-tight tabular-nums">
            {formatAmountNoDecimals(Math.abs(r.netBalance))}
          </p>
        </Reveal>
        {positive ? (
          <Reveal delay={1300}>
            <p className="mt-4 text-2xl">
              That's a <span className="font-black">{Math.round(r.savingsRate)}%</span> savings
              rate.
            </p>
          </Reveal>
        ) : null}
      </>,
    );
  }

  add(
    "personality",
    "bg-gradient-to-br from-pink-500 via-fuchsia-700 to-violet-950",
    <Personality r={r} />,
  );

  add(
    "summary",
    "bg-gradient-to-br from-zinc-800 via-zinc-900 to-black",
    <Summary r={r} />,
  );

  return slides;
}

/* ---------- pieces ---------- */

function Reveal({ delay, children }: { delay: number; children: ReactNode }) {
  return (
    <div
      className="animate-in fade-in slide-in-from-bottom-6 fill-mode-both duration-700"
      style={{ animationDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-2xl bg-black/20 p-4">
      <p className="text-3xl font-black tabular-nums">{value}</p>
      <p className="text-xs font-medium opacity-80">{label}</p>
    </div>
  );
}

function RankedList({
  items,
  delay,
  startRank = 1,
  showCount = false,
}: {
  items: { name: string; amount: number; count: number }[];
  delay: number;
  startRank?: number;
  showCount?: boolean;
}) {
  return (
    <ol className="mt-8 space-y-3">
      {items.map((item, i) => (
        <Reveal key={item.name} delay={delay + i * 180}>
          <li className="flex items-center gap-4">
            <span className="w-7 text-2xl font-black opacity-60">{startRank + i}</span>
            <span className="min-w-0 flex-1 truncate text-lg font-bold">{item.name}</span>
            <span className="text-sm tabular-nums opacity-80">
              {showCount ? `${item.count}×` : formatAmountNoDecimals(item.amount)}
            </span>
          </li>
        </Reveal>
      ))}
    </ol>
  );
}

function Personality({ r }: { r: YearInReview }) {
  return (
    <div className="text-center">
      <Reveal delay={0}>
        <p className="text-xl font-medium">Your {r.year} spending personality</p>
      </Reveal>
      <Reveal delay={700}>
        <p className="mt-6 text-6xl leading-none font-black tracking-tight">
          {r.personality.title}
        </p>
      </Reveal>
      <Reveal delay={1400}>
        <p className="mx-auto mt-6 max-w-xs text-lg opacity-90">{r.personality.description}</p>
      </Reveal>
    </div>
  );
}

function Summary({ r }: { r: YearInReview }) {
  const rows: [string, string][] = [
    ["Total spent", formatAmountNoDecimals(r.totalExpenses)],
    ["Transactions", String(r.transactionCount)],
    ["Top product", r.topProducts[0]?.name ?? "–"],
    ["Top store", r.topStores[0]?.name ?? "–"],
    ["Top category", r.topTags[0]?.name ?? "–"],
    ["Biggest month", r.topMonth ? MONTHS[r.topMonth.month] : "–"],
  ];
  return (
    <div className="rounded-3xl bg-gradient-to-br from-fuchsia-600 via-purple-700 to-indigo-900 p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-700">
      <p className="text-xs font-semibold tracking-widest uppercase opacity-80">
        {r.year} Wrapped
      </p>
      <p className="mt-1 text-3xl font-black tracking-tight">{r.personality.title}</p>
      <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-4">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-[11px] font-medium uppercase opacity-70">{label}</dt>
            <dd className="truncate text-lg font-bold">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function CountUp({ value, duration = 1500 }: { value: number; duration?: number }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let frame: number;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(value * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);

  return <>{formatAmountNoDecimals(display)}</>;
}
