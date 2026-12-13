import { useRef } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRightIcon,
  BarChart3Icon,
  CalendarClockIcon,
  CalendarRangeIcon,
  CheckCheckIcon,
  GaugeIcon,
  GemIcon,
  GithubIcon,
  LayersIcon,
  ListChecksIcon,
  MonitorIcon,
  PackageIcon,
  PlugIcon,
  ReceiptTextIcon,
  RepeatIcon,
  ScanLineIcon,
  SearchIcon,
  ShoppingBasketIcon,
  SparklesIcon,
  TagsIcon,
  TrendingUpIcon,
  WalletIcon,
  ZapIcon,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { authClient } from "@/features/auth/auth-client";
import { cn } from "@/lib/utils";

import {
  MONITOR_SIZE_CLASS,
  MonitorFrame,
  PHONE_SIZE_CLASS,
  PhoneFrame,
} from "./device-frames";
import { ScrollDevice } from "./scroll-device";

type Point = { icon: LucideIcon; title: string; text: string };

type Feature = {
  id: string;
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  body: string;
  layout: "list" | "cards";
  points: Point[];
  screen: string;
  alt: string;
};

const SCREENS = "/screenshots/landing";

const features: Feature[] = [
  {
    id: "logging",
    icon: ZapIcon,
    eyebrow: "Logging",
    title: "Scan the receipt, skip the typing.",
    body: "Take a photo of the receipt and every line is read for you. Items you've bought before are matched to your products.",
    layout: "list",
    points: [
      {
        icon: ScanLineIcon,
        title: "Receipt scan",
        text: "Upload a photo or PDF, then review each line before it becomes a transaction.",
      },
      {
        icon: SparklesIcon,
        title: "Gets better as you go",
        text: "Confirm a match once and the same receipt line is matched next time.",
      },
      {
        icon: ZapIcon,
        title: "Shortcuts and quick log",
        text: "No receipt? Your morning coffee or bus ticket is one tap away on the home screen.",
      },
    ],
    screen: `${SCREENS}/scan.jpg`,
    alt: "Scanned receipt lines matched to products, ready to save as a transaction",
  },
  {
    id: "transactions",
    icon: ReceiptTextIcon,
    eyebrow: "Transactions",
    title: "Every receipt, line by line.",
    body: "A transaction keeps each item you bought, so a 1 500 kr grocery run tells you what was actually in the bag.",
    layout: "cards",
    points: [
      {
        icon: LayersIcon,
        title: "Itemised",
        text: "Each transaction holds its products, prices and quantities.",
      },
      {
        icon: CalendarRangeIcon,
        title: "Grouped by day",
        text: "Browse month by month with daily totals.",
      },
      {
        icon: PlugIcon,
        title: "Bank imports",
        text: "Connect an integration and review imports before they land.",
      },
      {
        icon: GaugeIcon,
        title: "Month at a glance",
        text: "Count, average per day and items per purchase up top.",
      },
    ],
    screen: `${SCREENS}/tx.jpg`,
    alt: "Transaction list grouped by day with store names and totals",
  },
  {
    id: "analytics",
    icon: BarChart3Icon,
    eyebrow: "Analytics",
    title: "See where the money goes.",
    body: "Charts that compare this month with your usual one, so a busy week stands out before the month is over.",
    layout: "list",
    points: [
      {
        icon: TrendingUpIcon,
        title: "Charts to explore",
        text: "Cumulative spending against your average, daily activity, and spending by tag.",
      },
      {
        icon: SparklesIcon,
        title: "Monthly report",
        text: "Your pace, where you'll likely end up, and new purchases worth a look.",
      },
      {
        icon: CalendarRangeIcon,
        title: "Year overview",
        text: "Month-by-month bars, your biggest splurges, and every product, tag and store you spent on.",
      },
    ],
    screen: `${SCREENS}/analytics.jpg`,
    alt: "Cumulative spending chart compared with the last three months, and daily activity",
  },
  {
    id: "products",
    icon: PackageIcon,
    eyebrow: "Products and tags",
    title: "Know what you buy, not only where.",
    body: "Spending is tracked per product, and tags group them however you think about money.",
    layout: "cards",
    points: [
      {
        icon: PackageIcon,
        title: "Product catalogue",
        text: "Every product keeps its own price history and totals.",
      },
      {
        icon: TagsIcon,
        title: "Flexible tags",
        text: "One product can be both Groceries and Food.",
      },
      {
        icon: SearchIcon,
        title: "Find anything",
        text: "Search products and spot the ones without a tag.",
      },
      {
        icon: BarChart3Icon,
        title: "Breakdowns",
        text: "Analytics split by tag, product and store.",
      },
    ],
    screen: `${SCREENS}/products.jpg`,
    alt: "Product list with colour-coded tags",
  },
  {
    id: "recurring",
    icon: RepeatIcon,
    eyebrow: "Recurring",
    title: "Subscriptions stop sneaking up on you.",
    body: "Rent, streaming, salary: add it once and it's logged for you every week, month or year.",
    layout: "list",
    points: [
      {
        icon: CalendarClockIcon,
        title: "Logged automatically",
        text: "Recurring expenses and income turn into transactions on schedule.",
      },
      {
        icon: WalletIcon,
        title: "Monthly cost, normalised",
        text: "Weekly and yearly items are converted so the totals compare.",
      },
      {
        icon: RepeatIcon,
        title: "Pause or end",
        text: "Cancelled a subscription? Mark it inactive and keep the history.",
      },
    ],
    screen: `${SCREENS}/recurring.jpg`,
    alt: "Recurring expenses with monthly income and spend totals",
  },
  {
    id: "shopping",
    icon: ShoppingBasketIcon,
    eyebrow: "Shopping",
    title: "From shopping list to transaction.",
    body: "Write the list at home, tick items off in the store, then check out to log the whole trip.",
    layout: "cards",
    points: [
      {
        icon: ListChecksIcon,
        title: "Shared products",
        text: "The list uses the same products as your transactions.",
      },
      {
        icon: CheckCheckIcon,
        title: "Tick off as you go",
        text: "Checked items move out of the way.",
      },
      {
        icon: ReceiptTextIcon,
        title: "Checkout",
        text: "Add prices and save the trip as one transaction.",
      },
      {
        icon: RepeatIcon,
        title: "Ready next week",
        text: "Clear completed items and start again.",
      },
    ],
    screen: `${SCREENS}/shopping.jpg`,
    alt: "Shopping list with checked and unchecked groceries",
  },
];

const desktopPoints: Point[] = [
  {
    icon: CalendarRangeIcon,
    title: "Year overview",
    text: "Twelve months side by side, with highlights.",
  },
  {
    icon: SearchIcon,
    title: "Explore",
    text: "Dig into any product, tag or store.",
  },
  {
    icon: MonitorIcon,
    title: "Same account",
    text: "Log on the phone, review at the desk.",
  },
];

export function LandingPage({ isLoggedIn }: { isLoggedIn: boolean }) {
  const rootRef = useRef<HTMLElement>(null);

  const screens = [
    `${SCREENS}/home.jpg`,
    ...features.map((feature) => feature.screen),
    `${SCREENS}/desktop-overview.jpg`,
  ];

  return (
    <div className="min-h-screen overflow-x-clip bg-[#090a0b] text-white">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#090a0b]/80 backdrop-blur-xl">
        <nav className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Logo />
          <div className="hidden items-center gap-7 text-sm font-medium text-white/62 md:flex">
            <a className="transition hover:text-white" href="#logging">
              Features
            </a>
            <a className="transition hover:text-white" href="#analytics">
              Analytics
            </a>
            <a className="transition hover:text-white" href="#desktop">
              Desktop
            </a>
          </div>
          <PrimaryCta isLoggedIn={isLoggedIn} size="sm" />
        </nav>
      </header>

      <main ref={rootRef} className="group relative">
        <ScrollDevice rootRef={rootRef} screens={screens} />

        <Section index={0} className="min-h-svh pt-16">
          <div className="relative z-20 max-w-xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[.06] px-3 py-1 text-xs font-medium text-[#f3dfbd]">
              <GemIcon className="size-3.5" />
              Personal expense tracker
            </div>
            <h1 className="text-5xl font-semibold leading-[1.02] tracking-tight sm:text-6xl">
              Know where your money goes.
            </h1>
            <p className="mt-6 text-base leading-7 text-white/68 sm:text-lg">
              Log purchases in seconds, see what you buy item by item, and get
              a monthly report that tells you if you're on track. On your
              phone or at your desk.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <PrimaryCta isLoggedIn={isLoggedIn} size="lg" />
              <Button
                asChild
                variant="outline"
                size="lg"
                className="h-12 border-white/14 bg-white/[.04] px-5 text-base text-white hover:bg-white/[.09] hover:text-white"
              >
                <a href="#logging">See how it works</a>
              </Button>
            </div>
            <ul className="mt-10 grid grid-cols-3 gap-3 text-sm">
              {[
                ["Itemised", "receipts"],
                ["Monthly", "reports"],
                ["Your data", "only"],
              ].map(([strong, rest]) => (
                <li
                  key={strong}
                  className="rounded-lg border border-white/10 bg-white/[.03] px-3 py-3"
                >
                  <span className="block font-semibold text-white">
                    {strong}
                  </span>
                  <span className="text-white/55">{rest}</span>
                </li>
              ))}
            </ul>
          </div>
          <PhoneSlot
            src={screens[0]}
            alt="Home screen with balance, shortcuts and quick log"
          />
        </Section>

        {features.map((feature, i) => (
          <Section key={feature.id} id={feature.id} index={i + 1}>
            <FeatureContent feature={feature} />
            <PhoneSlot src={feature.screen} alt={feature.alt} />
          </Section>
        ))}

        <section
          id="desktop"
          className="relative flex min-h-svh flex-col items-center justify-center gap-10 px-4 py-24 sm:px-6 lg:px-8"
        >
          {/* The device centres on this block: the whole section is taller
              than the viewport. */}
          <div data-device-focus className="flex flex-col items-center gap-10">
            <div className="relative z-20 max-w-2xl text-center">
              <Eyebrow icon={MonitorIcon} label="Desktop" />
              <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
                More room to dig in.
              </h2>
              <p className="mt-4 text-base leading-7 text-white/65 sm:text-lg">
                Open the same account on a bigger screen. Charts get wider,
                lists get longer, and it's easier to follow a number down to the
                receipt behind it.
              </p>
            </div>
            {/* mb-12 leaves room for the monitor stand below the screen. */}
            <div
              data-device-slot="monitor"
              className={cn("relative mb-12 shrink-0", MONITOR_SIZE_CLASS)}
            >
              <MonitorFrame
                src={screens[screens.length - 1]}
                alt="Year overview on desktop with monthly spending chart and highlights"
                className="absolute inset-x-0 top-0 lg:group-data-[device-ready]:invisible"
              />
            </div>
          </div>
          <ul className="relative z-20 mt-6 grid w-full max-w-4xl gap-4 sm:grid-cols-3">
            {desktopPoints.map((point) => (
              <li key={point.title} className="flex gap-3">
                <point.icon className="mt-0.5 size-5 shrink-0 text-[#5ee098]" />
                <div>
                  <p className="font-medium">{point.title}</p>
                  <p className="mt-1 text-sm leading-6 text-white/58">
                    {point.text}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="relative z-20 border-t border-white/10 bg-[#0d0f10] px-4 pt-20 pb-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col gap-6 rounded-2xl border border-[#f3dfbd]/20 bg-[#f3dfbd] p-8 text-[#17110a] sm:p-10 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-2xl font-semibold sm:text-3xl">
                Start with one purchase.
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#5f4d34]">
                Sign in with GitHub and log what you bought today. The reports
                fill in as you go.
              </p>
            </div>
            <PrimaryCta isLoggedIn={isLoggedIn} size="lg" tone="dark" />
          </div>
          <div className="mt-10 flex flex-col items-center justify-between gap-4 text-sm text-white/45 sm:flex-row">
            <Logo />
            <p>© {new Date().getFullYear()} Expenses</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Section({
  id,
  index,
  className,
  children,
}: {
  id?: string;
  index: number;
  className?: string;
  children: React.ReactNode;
}) {
  // Even sections put the content left and the phone right; odd ones swap.
  const phoneLeft = index % 2 === 1;
  return (
    <section
      id={id}
      className={cn("relative flex min-h-[90svh] items-center", className)}
    >
      <div
        className={cn(
          "mx-auto grid w-full max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8",
          phoneLeft && "lg:[&>*:first-child]:order-2",
        )}
      >
        {children}
      </div>
    </section>
  );
}

function PhoneSlot({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="flex justify-center">
      <div data-device-slot className={PHONE_SIZE_CLASS}>
        <PhoneFrame
          src={src}
          alt={alt}
          className="lg:group-data-[device-ready]:invisible"
        />
      </div>
    </div>
  );
}

function FeatureContent({ feature }: { feature: Feature }) {
  return (
    <div className="relative z-20 max-w-xl lg:justify-self-center">
      <Eyebrow icon={feature.icon} label={feature.eyebrow} />
      <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-[2.75rem]">
        {feature.title}
      </h2>
      <p className="mt-5 text-base leading-7 text-white/65 sm:text-lg">
        {feature.body}
      </p>

      {feature.layout === "list" ? (
        <ul className="mt-8 space-y-5">
          {feature.points.map((point) => (
            <li key={point.title} className="flex gap-4">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[.04]">
                <point.icon className="size-4 text-[#f3dfbd]" />
              </span>
              <div>
                <p className="font-medium">{point.title}</p>
                <p className="mt-1 text-sm leading-6 text-white/58">
                  {point.text}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="mt-8 grid gap-3 sm:grid-cols-2">
          {feature.points.map((point) => (
            <li
              key={point.title}
              className="rounded-xl border border-white/10 bg-white/[.035] p-4"
            >
              <point.icon className="size-4 text-[#5ee098]" />
              <p className="mt-3 font-medium">{point.title}</p>
              <p className="mt-1 text-sm leading-6 text-white/58">
                {point.text}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Eyebrow({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#f3dfbd]">
      <Icon className="size-4" />
      {label}
    </p>
  );
}

function Logo() {
  return (
    <Link
      to="/"
      className="inline-flex items-center gap-3 text-sm font-semibold text-white"
      aria-label="Expenses home"
    >
      <span className="grid size-9 place-items-center rounded-lg bg-[#f3dfbd] text-[#17110a]">
        <GemIcon className="size-4" />
      </span>
      <span>Expenses</span>
    </Link>
  );
}

function PrimaryCta({
  isLoggedIn,
  size,
  tone = "light",
}: {
  isLoggedIn: boolean;
  size: "sm" | "lg";
  tone?: "light" | "dark";
}) {
  const className = cn(
    size === "lg" ? "h-12 px-5 text-base" : "h-10 px-4",
    tone === "dark" && "bg-[#17110a] text-white hover:bg-[#17110a]/90",
  );

  if (isLoggedIn) {
    return (
      <Button asChild size="lg" className={className}>
        <Link to="/dashboard">
          Go to dashboard
          <ArrowRightIcon className="size-4" />
        </Link>
      </Button>
    );
  }

  const signIn = () =>
    authClient.signIn.social({ provider: "github", callbackURL: "/dashboard" });

  return (
    <Button size="lg" className={className} onClick={signIn}>
      {size === "lg" && <GithubIcon className="size-4" />}
      {size === "lg" ? "Sign in with GitHub" : "Sign in"}
    </Button>
  );
}
