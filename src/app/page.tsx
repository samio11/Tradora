"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Bot,
  Boxes,
  Building2,
  CheckCircle2,
  Globe2,
  Package,
  ShieldCheck,
  Sparkles,
  TrendingUp,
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

/* ----------------------------- 3D primitives ----------------------------- */

function Tilt({
  children,
  className,
  intensity = 9,
}: {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState(
    "perspective(1200px) rotateX(0deg) rotateY(0deg)"
  );

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTransform(
      `perspective(1200px) rotateX(${(-py * intensity).toFixed(2)}deg) rotateY(${(
        px * intensity
      ).toFixed(2)}deg)`
    );
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={() => setTransform("perspective(1200px) rotateX(0deg) rotateY(0deg)")}
      style={{ transform }}
      className={cn(
        "relative transition-transform duration-200 ease-out [transform-style:preserve-3d]",
        className
      )}
    >
      {children}
    </div>
  );
}

function Cube({ className, delay = 0 }: { className?: string; delay?: number }) {
  const half = 26;
  const faces = [
    `translateZ(${half}px)`,
    `rotateY(180deg) translateZ(${half}px)`,
    `rotateY(90deg) translateZ(${half}px)`,
    `rotateY(-90deg) translateZ(${half}px)`,
    `rotateX(90deg) translateZ(${half}px)`,
    `rotateX(-90deg) translateZ(${half}px)`,
  ];
  return (
    <div className={cn("pointer-events-none", className)} style={{ perspective: "600px" }}>
      <div
        className="relative h-[52px] w-[52px] animate-spin-3d [transform-style:preserve-3d]"
        style={{ animationDelay: `${delay}s` }}
      >
        {faces.map((t, i) => (
          <span
            key={i}
            className="absolute inset-0 rounded-md border border-primary/25 bg-gradient-to-br from-primary/15 to-accent/15 backdrop-blur-[1px]"
            style={{ transform: t }}
          />
        ))}
      </div>
    </div>
  );
}

function Counter({
  to,
  prefix = "",
  suffix = "",
  duration = 1500,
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
        "transition-all duration-700 ease-out",
        shown ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0",
        className
      )}
    >
      {children}
    </div>
  );
}

/* --------------------------------- data ---------------------------------- */

const FEATURE_CARDS = [
  {
    icon: Building2,
    title: "Multi-Tenant Isolation & RBAC",
    desc: "Isolated workspaces for multiple businesses with OWNER, ADMIN, MANAGER, and STAFF permissions.",
  },
  {
    icon: Boxes,
    title: "Multi-Warehouse Inventory",
    desc: "Atomic stock in/out, warehouse transfers, low-stock alerts, valuation, and negative-stock prevention.",
  },
  {
    icon: Truck,
    title: "Orders, Procurement & Shipments",
    desc: "End-to-end purchase orders, sales orders with duplicate-deduction guard, and shipment timelines.",
  },
  {
    icon: BarChart3,
    title: "Financials & Real-Time Analytics",
    desc: "Track income, expenses, bKash/Nagad/Stripe records, and Redis-cached executive dashboards.",
  },
  {
    icon: Bot,
    title: "AI RAG Supply Chain Assistant",
    desc: "Query live organization metrics and uploaded PDF/DOCX/CSV supplier contracts with citations.",
  },
  {
    icon: ShieldCheck,
    title: "Enterprise-Grade Security",
    desc: "Better Auth sessions, Google OAuth, Zod validation, Decimal financial precision, and audit logs.",
  },
];

const HERO_HIGHLIGHTS = [
  "Org-isolated data & RBAC",
  "BDT ৳ / USD $ native",
  "AI RAG with citations",
];

const MARQUEE_ITEMS = [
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

  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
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
        <section className="relative overflow-hidden">
          {/* Aurora field */}
          <div className="bg-grid pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,#000_55%,transparent_100%)]" />
          <div className="pointer-events-none absolute left-1/2 top-[-16rem] h-[30rem] w-[52rem] animate-aurora rounded-full bg-primary/25 blur-[130px]" />
          <div className="pointer-events-none absolute right-[14%] top-24 h-80 w-80 animate-aurora rounded-full bg-accent/25 blur-[110px] [animation-delay:-6s]" />
          <div className="pointer-events-none absolute left-[12%] top-56 h-72 w-72 animate-aurora rounded-full bg-info/20 blur-[110px] [animation-delay:-11s]" />

          {/* Floating 3D cubes */}
          <Cube className="absolute left-[7%] top-40 hidden animate-float-x lg:block" />
          <Cube className="absolute right-[9%] top-64 hidden animate-float-x [animation-delay:1.5s] lg:block" />

          <div className="relative mx-auto max-w-7xl px-4 pb-24 pt-16 sm:px-6 sm:pt-24">
            <div className="mx-auto max-w-4xl text-center">
              <Badge
                variant="secondary"
                className="mb-6 animate-fade-in gap-1.5 border-primary/20 bg-primary/10 px-3.5 py-1.5 text-xs font-medium text-primary"
              >
                <Globe2 className="h-3.5 w-3.5" />
                {t("badge")}
              </Badge>

              <h1 className="text-balance text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl lg:text-[4.25rem]">
                <span className="text-gradient animate-gradient-pan [background-size:220%_auto]">
                  {t("heroTitle")}
                </span>
              </h1>

              <p className="mx-auto mt-6 max-w-2xl text-pretty text-base text-muted-foreground sm:text-lg">
                {t("heroSubtitle")}
              </p>

              <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Button
                  size="lg"
                  className="group w-full gap-2 shadow-lg shadow-primary/25 transition-transform hover:-translate-y-0.5 sm:w-auto"
                  asChild
                >
                  <Link href="/register">
                    {t("startFree")}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" className="w-full sm:w-auto" asChild>
                  <Link href="/login">{t("signIn")}</Link>
                </Button>
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
                {HERO_HIGHLIGHTS.map((item) => (
                  <span key={item} className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            {/* 3D interactive product preview */}
            <div className="relative mx-auto mt-16 max-w-5xl [perspective:2000px]">
              <Tilt intensity={7} className="surface-glow">
                <div className="relative overflow-hidden rounded-2xl border border-border/70 bg-card/90 shadow-2xl [transform-style:preserve-3d]">
                  {/* Browser chrome */}
                  <div className="flex items-center gap-1.5 border-b border-border/70 bg-muted/40 px-4 py-3">
                    <span className="size-2.5 rounded-full bg-destructive/70" />
                    <span className="size-2.5 rounded-full bg-warning/70" />
                    <span className="size-2.5 rounded-full bg-success/70" />
                    <span className="ml-3 rounded-md bg-background/80 px-3 py-1 text-[11px] text-muted-foreground">
                      app.tradora.io/dashboard
                    </span>
                    <span className="ml-auto hidden items-center gap-1 rounded-md bg-background/80 px-2.5 py-1 text-[11px] text-muted-foreground sm:flex">
                      <Zap className="h-3 w-3 text-accent" />
                      Live
                    </span>
                  </div>

                  <div className="grid gap-4 p-5 sm:grid-cols-4">
                    {[
                      { label: "Monthly Revenue", value: "৳ 1,248,900", tone: "text-success" },
                      { label: "Inventory Value", value: "৳ 864,300", tone: "text-primary" },
                      { label: "Sales Orders", value: "182", tone: "text-foreground" },
                      { label: "Low Stock", value: "7 SKUs", tone: "text-warning" },
                    ].map((kpi) => (
                      <div
                        key={kpi.label}
                        className="rounded-xl border border-border/70 bg-background p-3.5"
                      >
                        <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                          {kpi.label}
                        </p>
                        <p className={cn("num mt-1.5 text-lg font-semibold tracking-tight", kpi.tone)}>
                          {kpi.value}
                        </p>
                      </div>
                    ))}

                    <div className="rounded-xl border border-border/70 bg-background p-3.5 sm:col-span-2">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        Revenue vs Expenses
                      </p>
                      <div className="mt-3 flex h-20 items-end gap-1.5">
                        {[45, 62, 38, 74, 55, 88, 66, 92].map((h, i) => (
                          <div
                            key={i}
                            className="flex-1 rounded-t bg-gradient-to-t from-primary/40 to-primary"
                            style={{ height: `${h}%` }}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-border/70 bg-background p-3.5 sm:col-span-2">
                      <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        <Sparkles className="h-3 w-3 text-accent" />
                        AI Copilot
                      </p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        &ldquo;Which products are running low on stock?&rdquo;
                      </p>
                      <p className="mt-2 rounded-lg bg-accent/10 p-2.5 text-xs text-foreground">
                        7 SKUs are below their minimum threshold, led by Basmati Rice 5kg and Cotton
                        Fabric.
                      </p>
                    </div>
                  </div>

                  {/* Floating 3D chips that pop forward */}
                  <div className="pointer-events-none absolute -left-5 top-24 hidden [transform:translateZ(80px)] md:block">
                    <div className="flex items-center gap-2 rounded-xl border border-border/70 bg-card px-3 py-2 shadow-xl">
                      <span className="grid h-8 w-8 place-items-center rounded-lg bg-success/10 text-success">
                        <TrendingUp className="h-4 w-4" />
                      </span>
                      <span className="text-left">
                        <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                          Revenue
                        </span>
                        <span className="num block text-sm font-semibold text-success">+24.8%</span>
                      </span>
                    </div>
                  </div>

                  <div className="pointer-events-none absolute -right-5 top-40 hidden [transform:translateZ(90px)] md:block">
                    <div className="flex items-center gap-2 rounded-xl border border-border/70 bg-card px-3 py-2 shadow-xl">
                      <span className="grid h-8 w-8 place-items-center rounded-lg bg-warning/10 text-warning">
                        <Bell className="h-4 w-4" />
                      </span>
                      <span className="text-left">
                        <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                          Low Stock
                        </span>
                        <span className="num block text-sm font-semibold text-warning">
                          7 SKUs
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="pointer-events-none absolute bottom-16 -right-4 hidden [transform:translateZ(70px)] md:block">
                    <div className="flex items-center gap-2 rounded-xl border border-border/70 bg-card px-3 py-2 shadow-xl">
                      <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
                        <Package className="h-4 w-4" />
                      </span>
                      <span className="text-left">
                        <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                          Moving now
                        </span>
                        <span className="num block text-sm font-semibold">128 units</span>
                      </span>
                    </div>
                  </div>
                </div>
              </Tilt>

              {/* Ground reflection glow */}
              <div className="pointer-events-none absolute -bottom-10 left-1/2 h-24 w-3/4 -translate-x-1/2 rounded-full bg-primary/20 blur-3xl" />
            </div>
          </div>
        </section>

        {/* ------------------------------ Marquee ---------------------------- */}
        <section className="border-y border-border/60 bg-muted/30 py-5">
          <div className="relative flex overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
            <div className="flex min-w-full shrink-0 animate-marquee items-center gap-10 pr-10">
              {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, i) => (
                <span
                  key={i}
                  className="whitespace-nowrap text-sm font-semibold uppercase tracking-wider text-muted-foreground/70"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------- Stats ----------------------------- */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { value: 6, suffix: "+", label: "Core business modules", tone: "text-primary" },
              { value: 2, suffix: "", label: "Native currencies (৳ / $)", tone: "text-accent" },
              { value: 100, suffix: "%", label: "Tenant data isolation", tone: "text-success" },
              { value: 24, suffix: "/7", label: "AI RAG knowledge access", tone: "text-warning" },
            ].map((s, i) => (
              <Reveal key={s.label} delay={i * 80}>
                <div className="hover-lift relative overflow-hidden rounded-2xl border border-border/70 bg-card p-6 shadow-xs">
                  <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
                  <p className={cn("text-3xl font-bold tracking-tight sm:text-4xl", s.tone)}>
                    <Counter to={s.value} suffix={s.suffix} />
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">{s.label}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ----------------------------- Features ---------------------------- */}
        <section className="relative overflow-hidden border-t border-border/60 bg-muted/30 py-16 sm:py-24">
          <div className="pointer-events-none absolute left-1/2 top-0 h-72 w-72 -translate-x-1/2 rounded-full bg-primary/10 blur-[110px]" />
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
            <Reveal className="mx-auto max-w-2xl text-center">
              <h2 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">
                {t("featuresTitle")}
              </h2>
              <p className="mt-3 text-sm text-muted-foreground sm:text-base">
                {t("featuresSubtitle")}
              </p>
            </Reveal>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURE_CARDS.map((f, i) => {
                const Icon = f.icon;
                return (
                  <Reveal key={f.title} delay={i * 70}>
                    <Tilt intensity={8} className="h-full">
                      <div className="group relative h-full overflow-hidden rounded-2xl border border-border/70 bg-card p-6 shadow-xs transition-shadow duration-300 hover:shadow-xl [transform-style:preserve-3d]">
                        <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                          <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-primary/15 blur-2xl" />
                        </div>
                        <div
                          className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary/15 to-accent/15 text-primary ring-1 ring-inset ring-primary/10 transition-transform duration-300 group-hover:scale-110 [transform:translateZ(40px)]"
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <h3 className="text-base font-semibold tracking-tight [transform:translateZ(24px)]">
                          {f.title}
                        </h3>
                        <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
                      </div>
                    </Tilt>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* ---------------------------- Dual market -------------------------- */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
          <Reveal>
            <div className="surface-glow relative grid gap-10 overflow-hidden rounded-3xl border border-border/70 bg-card p-6 shadow-sm sm:p-10 lg:grid-cols-2 lg:items-center">
              <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 animate-aurora rounded-full bg-accent/15 blur-3xl" />
              <div className="relative">
                <Badge variant="outline" className="mb-3 border-primary/20 text-primary">
                  Dual Market
                </Badge>
                <h3 className="text-balance text-2xl font-bold tracking-tight sm:text-3xl">
                  {t("dualMarketTitle")}
                </h3>
                <p className="mt-3 text-sm text-muted-foreground sm:text-base">
                  {t("dualMarketDesc")}
                </p>
                <ul className="mt-6 space-y-2 text-sm">
                  {[
                    "Strict currency isolation — never mixed",
                    "Region-aware tax, phone & address formats",
                    "Local payment rails for both markets",
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2 text-muted-foreground">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="relative grid gap-4 sm:grid-cols-2 [perspective:1400px]">
                <Tilt intensity={10}>
                  <div className="hover-lift group relative overflow-hidden rounded-2xl border border-border/70 bg-background p-5 shadow-xs">
                    <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                        Bangladesh Market
                      </span>
                      <span className="text-2xl" aria-hidden>
                        🇧🇩
                      </span>
                    </div>
                    <div className="mt-3 text-xl font-bold tracking-tight">BDT (৳)</div>
                    <div className="text-xs text-muted-foreground">Asia/Dhaka</div>
                    <ul className="mt-4 space-y-1.5 text-xs text-muted-foreground">
                      <li>+880 phone format</li>
                      <li>bKash, Nagad, Bank, Cash</li>
                      <li>English &amp; বাংলা UI</li>
                    </ul>
                  </div>
                </Tilt>

                <Tilt intensity={10}>
                  <div className="hover-lift group relative overflow-hidden rounded-2xl border border-border/70 bg-background p-5 shadow-xs">
                    <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-accent/10 blur-2xl" />
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-accent">
                        United States Market
                      </span>
                      <span className="text-2xl" aria-hidden>
                        🇺🇸
                      </span>
                    </div>
                    <div className="mt-3 text-xl font-bold tracking-tight">USD ($)</div>
                    <div className="text-xs text-muted-foreground">US Time Zones</div>
                    <ul className="mt-4 space-y-1.5 text-xs text-muted-foreground">
                      <li>+1 phone · State &amp; ZIP</li>
                      <li>Stripe, Card, Bank, Cash</li>
                      <li>Strict currency isolation</li>
                    </ul>
                  </div>
                </Tilt>
              </div>
            </div>
          </Reveal>
        </section>

        {/* -------------------------------- CTA ------------------------------ */}
        <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
          <Reveal>
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-primary-dark px-6 py-14 text-center shadow-xl sm:px-12 sm:py-20">
              <div className="bg-dots pointer-events-none absolute inset-0 opacity-20" />
              <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 animate-aurora rounded-full bg-white/10 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-24 -right-16 h-72 w-72 animate-aurora rounded-full bg-accent/30 blur-3xl [animation-delay:-8s]" />

              <div className="relative mx-auto max-w-2xl">
                <h3 className="text-balance text-3xl font-bold tracking-tight text-primary-foreground sm:text-4xl">
                  Ready to modernize your supply chain?
                </h3>
                <p className="mt-3 text-sm text-primary-foreground/80 sm:text-base">
                  Spin up an isolated workspace in seconds — no credit card required.
                </p>
                <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <Button
                    size="lg"
                    variant="secondary"
                    className="group w-full gap-2 shadow-lg sm:w-auto"
                    asChild
                  >
                    <Link href="/register">
                      {t("startFree")}
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </Button>
                  <Button
                    size="lg"
                    variant="ghost"
                    className="w-full border border-white/25 text-primary-foreground hover:bg-white/10 sm:w-auto"
                    asChild
                  >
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

      <footer className="border-t border-border/60 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <BrandLogo size="sm" textClassName="text-sm text-foreground" />
          <span>
            © {new Date().getFullYear()} Tradora — Multi-Tenant Supply Chain Management SaaS
          </span>
        </div>
      </footer>
    </div>
  );
}
