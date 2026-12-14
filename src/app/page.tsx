"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bot,
  Boxes,
  Building2,
  CheckCircle2,
  ChevronDown,
  Globe2,
  ShieldCheck,
  Sparkles,
  Truck,
  Zap,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { LanguageToggle } from "@/components/shared/LanguageToggle";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { cn } from "@/lib/utils";

/* The 3D cargo centerpiece is loaded on the client only, after first paint,
   so three.js never blocks the critical path and never runs during SSR. */
const CargoScene = dynamic(
  () => import("@/components/landing/CargoScene").then((m) => m.CargoScene),
  { ssr: false }
);

/* ----------------------------- subtle motion ----------------------------- */

function Counter({
  to,
  prefix = "",
  suffix = "",
  duration = 1400,
}: {
  to: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
}) {
  const [value, setValue] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !started.current) {
          started.current = true;
          const start = performance.now();
          const tick = (now: number) => {
            const p = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - p, 3);
            setValue(Math.round(eased * to));
            if (p < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }
      },
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [to, duration]);

  return (
    <span ref={ref} className="num">
      {prefix}
      {value.toLocaleString()}
      {suffix}
    </span>
  );
}

function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={cn(
        "transition-all duration-500 ease-out",
        shown ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0",
        className
      )}
    >
      {children}
    </div>
  );
}

/* Shared page shell — wide and edge-to-edge so the layout never reads as a
   narrow centred column, while still capping line length on ultra-wide screens. */
const SHELL = "mx-auto w-full max-w-[1600px] px-6 sm:px-10";

/* Tech / brand names are proper nouns, kept the same across both locales. */
const STACK_ITEMS = [
  "Multi-Tenant",
  "RBAC",
  "RTK Query",
  "PostgreSQL + pgvector",
  "Redis Cache",
  "Stripe",
  "bKash",
  "Nagad",
  "Better Auth",
  "Cloudinary",
  "RAG AI",
  "BDT ৳ / USD $",
];

/* --------------------------------- page ---------------------------------- */

export default function LandingPage() {
  const t = useTranslations("landing");
  const tCommon = useTranslations("common");

  const heroHighlights = [t("heroHighlight1"), t("heroHighlight2"), t("heroHighlight3")];

  const features = [
    { icon: Building2, title: t("feature1Title"), desc: t("feature1Desc") },
    { icon: Boxes, title: t("feature2Title"), desc: t("feature2Desc") },
    { icon: Truck, title: t("feature3Title"), desc: t("feature3Desc") },
    { icon: BarChart3, title: t("feature4Title"), desc: t("feature4Desc") },
    { icon: Bot, title: t("feature5Title"), desc: t("feature5Desc") },
    { icon: ShieldCheck, title: t("feature6Title"), desc: t("feature6Desc") },
  ];

  const kpis = [
    { label: t("kpiMonthlyRevenue"), value: "৳ 1,248,900", tone: "text-success" },
    { label: t("kpiInventoryValue"), value: "৳ 864,300", tone: "text-primary" },
    { label: t("kpiSalesOrders"), value: "182", tone: "text-foreground" },
    { label: t("kpiLowStock"), value: "7 SKUs", tone: "text-warning" },
  ];

  const stats = [
    { value: 6, suffix: "+", label: t("statModules"), tone: "text-primary" },
    { value: 2, suffix: "", label: t("statCurrencies"), tone: "text-accent" },
    { value: 100, suffix: "%", label: t("statIsolation"), tone: "text-success" },
    { value: 24, suffix: "/7", label: t("statRag"), tone: "text-warning" },
  ];

  const dualList = [t("dualList1"), t("dualList2"), t("dualList3")];

  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center justify-between px-6 sm:px-10">
          <Link href="/" className="flex items-center">
            <BrandLogo size="md" textClassName="text-lg" />
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageToggle />
            <ThemeToggle />
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link href="/login">{tCommon("login")}</Link>
            </Button>
            <Button size="sm" className="gap-1.5" asChild>
              <Link href="/register">
                {tCommon("register")}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        {/* ------------------------------- Hero ------------------------------ */}
        <section className="relative overflow-hidden border-b border-border">
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute -top-48 left-[6%] h-[560px] w-[1200px] -translate-x-1/4 rounded-full bg-primary/[0.12] blur-[150px]" />
            <div className="absolute -bottom-40 right-[-6%] h-[460px] w-[680px] rounded-full bg-accent/[0.12] blur-[150px]" />
          </div>

          <div className="relative grid min-h-[100svh] items-center gap-10 px-6 pb-16 pt-28 sm:px-10 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-0 lg:px-0 lg:pb-0 lg:pt-0">
            <div className="relative z-10 w-full lg:pl-[min(9vw,150px)] lg:pr-8">
              <Badge
                variant="outline"
                className="mb-6 gap-1.5 border-border bg-card/60 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur"
              >
                <Globe2 className="h-3.5 w-3.5" />
                {t("badge")}
              </Badge>

              <h1 className="text-balance text-4xl font-semibold leading-[1.02] tracking-tight sm:text-5xl lg:text-[4rem] xl:text-[4.4rem]">
                {t("heroTitle")}
              </h1>

              <p className="mt-6 max-w-lg text-pretty text-base text-muted-foreground sm:text-lg">
                {t("heroSubtitle")}
              </p>

              <div className="mt-9 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
                <Button size="lg" className="group w-full gap-2 sm:w-auto" asChild>
                  <Link href="/register">
                    {t("startFree")}
                    <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" className="w-full sm:w-auto" asChild>
                  <Link href="/login">{t("signIn")}</Link>
                </Button>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
                {heroHighlights.map((item) => (
                  <span key={item} className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            {/* --------------- 3D cargo centerpiece — bleeds to the edge ------ */}
            <div className="relative w-full">
              {/* soft ground glow — also the no-WebGL fallback visual */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-12 bottom-10 h-28 rounded-[50%] bg-primary/15 blur-[80px]"
              />
              <CargoScene className="relative aspect-[4/3] w-full sm:aspect-[16/10] lg:aspect-auto lg:h-[100svh]" />
            </div>
          </div>

          {/* scroll cue */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-7 hidden justify-center lg:flex"
          >
            <span className="flex h-9 w-6 items-start justify-center rounded-full border border-border bg-background/40 pt-1.5 backdrop-blur">
              <ChevronDown className="h-3.5 w-3.5 animate-bounce text-muted-foreground" />
            </span>
          </div>
        </section>

        {/* ---------------------------- Tech stack --------------------------- */}
        <section className="border-b border-border bg-muted/30 py-7">
          <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-center gap-x-8 gap-y-3 px-6 sm:px-10">
            {STACK_ITEMS.map((item) => (
              <span
                key={item}
                className="text-xs font-medium uppercase tracking-wider text-muted-foreground/70"
              >
                {item}
              </span>
            ))}
          </div>
        </section>

        {/* ------------------------- Product preview ------------------------- */}
        <section className={cn(SHELL, "py-20 sm:py-28")}>
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
              {t("previewTitle")}
            </h2>
            <p className="mt-3 text-sm text-muted-foreground sm:text-base">
              {t("previewSubtitle")}
            </p>
          </Reveal>

          <Reveal className="mx-auto mt-12 max-w-4xl" delay={80}>
            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
              <div className="flex items-center gap-1.5 border-b border-border bg-muted/40 px-4 py-3">
                <span className="size-2.5 rounded-full bg-border" />
                <span className="size-2.5 rounded-full bg-border" />
                <span className="size-2.5 rounded-full bg-border" />
                <span className="ml-3 rounded-md border border-border bg-background px-3 py-1 text-[11px] text-muted-foreground">
                  app.tradora.io/dashboard
                </span>
                <span className="ml-auto hidden items-center gap-1 text-[11px] text-muted-foreground sm:flex">
                  <Zap className="h-3 w-3 text-accent" />
                  {t("live")}
                </span>
              </div>

              <div className="grid gap-4 p-5 sm:grid-cols-4">
                {kpis.map((kpi) => (
                  <div key={kpi.label} className="rounded-lg border border-border bg-background p-3.5">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      {kpi.label}
                    </p>
                    <p className={cn("num mt-1.5 text-lg font-semibold tracking-tight", kpi.tone)}>
                      {kpi.value}
                    </p>
                  </div>
                ))}

                <div className="rounded-lg border border-border bg-background p-3.5 sm:col-span-2">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    {t("chartRevVsExp")}
                  </p>
                  <div className="mt-3 flex h-20 items-end gap-1.5">
                    {[45, 62, 38, 74, 55, 88, 66, 92].map((h, i) => (
                      <div
                        key={i}
                        className="flex-1 rounded-t bg-primary/80"
                        style={{ height: `${h}%` }}
                      />
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-border bg-background p-3.5 sm:col-span-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    <Sparkles className="h-3 w-3 text-accent" />
                    {t("aiCopilot")}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">{t("aiQuestion")}</p>
                  <p className="mt-2 rounded-md bg-accent/10 p-2.5 text-xs text-foreground">
                    {t("aiAnswer")}
                  </p>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* ------------------------------- Stats ----------------------------- */}
        <section className="border-t border-border bg-muted/30 py-20 sm:py-28">
          <div className={cn(SHELL, "grid gap-4 sm:grid-cols-2 lg:grid-cols-4")}>
            {stats.map((s, i) => (
              <Reveal key={s.label} delay={i * 70}>
                <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
                  <p className={cn("text-3xl font-semibold tracking-tight sm:text-4xl", s.tone)}>
                    <Counter to={s.value} suffix={s.suffix} />
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">{s.label}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ----------------------------- Features ---------------------------- */}
        <section className="border-t border-border py-20 sm:py-28">
          <div className={SHELL}>
            <Reveal className="mx-auto max-w-2xl text-center">
              <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
                {t("featuresTitle")}
              </h2>
              <p className="mt-3 text-sm text-muted-foreground sm:text-base">
                {t("featuresSubtitle")}
              </p>
            </Reveal>

            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((f, i) => {
                const Icon = f.icon;
                return (
                  <Reveal key={f.title} delay={i * 60} className="h-full">
                    <div className="h-full rounded-xl border border-border bg-card p-6 shadow-xs transition-colors duration-150 ease-out hover:border-border-strong">
                      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="text-base font-semibold tracking-tight">{f.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.desc}</p>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* ---------------------------- Dual market -------------------------- */}
        <section className="border-t border-border bg-muted/30 py-20 sm:py-28">
          <Reveal className={SHELL}>
            <div className="grid gap-10 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-10 lg:grid-cols-2 lg:items-center">
              <div>
                <Badge variant="outline" className="mb-3 border-border text-muted-foreground">
                  {t("dualMarketBadge")}
                </Badge>
                <h3 className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
                  {t("dualMarketTitle")}
                </h3>
                <p className="mt-3 text-sm text-muted-foreground sm:text-base">
                  {t("dualMarketDesc")}
                </p>
                <ul className="mt-6 space-y-2 text-sm">
                  {dualList.map((item) => (
                    <li key={item} className="flex items-center gap-2 text-muted-foreground">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-border bg-background p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                      {t("marketBdName")}
                    </span>
                    <span className="text-2xl" aria-hidden>
                      🇧🇩
                    </span>
                  </div>
                  <div className="mt-3 text-xl font-semibold tracking-tight">BDT (৳)</div>
                  <div className="text-xs text-muted-foreground">{t("marketBdTimezone")}</div>
                  <ul className="mt-4 space-y-1.5 text-xs text-muted-foreground">
                    <li>{t("marketBdPhone")}</li>
                    <li>{t("marketBdPayments")}</li>
                    <li>{t("marketBdUi")}</li>
                  </ul>
                </div>

                <div className="rounded-lg border border-border bg-background p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-accent">
                      {t("marketUsName")}
                    </span>
                    <span className="text-2xl" aria-hidden>
                      🇺🇸
                    </span>
                  </div>
                  <div className="mt-3 text-xl font-semibold tracking-tight">USD ($)</div>
                  <div className="text-xs text-muted-foreground">{t("marketUsTimezone")}</div>
                  <ul className="mt-4 space-y-1.5 text-xs text-muted-foreground">
                    <li>{t("marketUsPhone")}</li>
                    <li>{t("marketUsPayments")}</li>
                    <li>{t("marketUsIsolation")}</li>
                  </ul>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* -------------------------------- CTA ------------------------------ */}
        <section className={cn(SHELL, "py-20 sm:py-28")}>
          <Reveal>
            <div className="relative overflow-hidden rounded-2xl border border-border bg-secondary px-6 py-14 text-center sm:px-12 sm:py-20">
              <div
                aria-hidden
                className="pointer-events-none absolute left-1/2 top-0 h-48 w-[520px] -translate-x-1/2 rounded-full bg-primary/15 blur-[100px]"
              />
              <div className="relative mx-auto max-w-2xl">
                <h3 className="text-balance text-3xl font-semibold tracking-tight text-secondary-foreground sm:text-4xl">
                  {t("ctaTitle")}
                </h3>
                <p className="mt-3 text-sm text-secondary-foreground/70 sm:text-base">
                  {t("ctaSubtitle")}
                </p>
                <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <Button size="lg" className="group w-full gap-2 sm:w-auto" asChild>
                    <Link href="/register">
                      {t("startFree")}
                      <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                    </Link>
                  </Button>
                  <Button size="lg" variant="outline" className="w-full sm:w-auto" asChild>
                    <Link href="/login">
                      {t("signIn")}
                      <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-border py-8">
        <div className="mx-auto flex w-full max-w-[1600px] flex-col items-center justify-between gap-4 px-6 text-xs text-muted-foreground sm:flex-row sm:px-10">
          <BrandLogo size="sm" textClassName="text-sm text-foreground" />
          <span>{t("footer", { year: new Date().getFullYear() })}</span>
        </div>
      </footer>
    </div>
  );
}
