"use client";

import Link from "next/link";
import React from "react";
import {
  Activity,
  BarChart3,
  Boxes,
  Bot,
  Check,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { LanguageToggle } from "@/components/shared/LanguageToggle";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

const VALUE_PROPS = [
  { icon: Boxes, title: "Inventory in sync", text: "Stock visibility across every warehouse" },
  { icon: BarChart3, title: "Live intelligence", text: "Financials and trends in real time" },
  { icon: Bot, title: "AI that knows your business", text: "Answers grounded in your own data" },
  { icon: ShieldCheck, title: "Private by design", text: "Tenant isolation and precise access" },
];

function AuthArtwork() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto h-[250px] w-full max-w-[520px] [perspective:1100px] sm:h-[280px] lg:my-5 lg:h-[310px]"
    >
      <div className="absolute left-1/2 top-1/2 h-[220px] w-[350px] -translate-x-1/2 -translate-y-1/2 animate-spin-slow rounded-[50%] border border-dashed border-white/15 sm:h-[250px] sm:w-[420px]" />
      <div className="absolute left-1/2 top-1/2 h-[185px] w-[300px] -translate-x-1/2 -translate-y-1/2 animate-spin-reverse rounded-[50%] border border-white/10 sm:h-[210px] sm:w-[360px]" />

      <div className="absolute left-1/2 top-1/2 w-[min(80%,390px)] -translate-x-1/2 -translate-y-1/2 animate-float">
        <div className="relative overflow-hidden rounded-2xl border border-white/20 bg-slate-950/55 p-3.5 shadow-[0_35px_90px_-32px_rgba(0,0,0,0.8)] backdrop-blur-xl [transform:rotateX(14deg)_rotateY(-12deg)] [transform-style:preserve-3d] sm:p-4">
          <div className="flex items-center gap-1.5 border-b border-white/10 pb-3">
            <span className="size-2 rounded-full bg-rose-400/90" />
            <span className="size-2 rounded-full bg-amber-300/90" />
            <span className="size-2 rounded-full bg-emerald-300/90" />
            <span className="ml-2 text-[10px] font-medium text-white/65">
              Tradora · Operations
            </span>
            <span className="ml-auto flex items-center gap-1 text-[9px] text-emerald-200">
              <span className="size-1.5 animate-pulse rounded-full bg-emerald-300" />
              LIVE
            </span>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              { label: "Revenue", value: "৳1.24M", color: "text-emerald-200" },
              { label: "Orders", value: "182", color: "text-sky-200" },
              { label: "In stock", value: "98.2%", color: "text-violet-200" },
            ].map((metric) => (
              <div
                key={metric.label}
                className="rounded-lg border border-white/10 bg-white/[0.06] p-2 [transform:translateZ(22px)]"
              >
                <p className="text-[8px] uppercase tracking-[0.12em] text-white/45">
                  {metric.label}
                </p>
                <p className={`mt-1 text-xs font-bold ${metric.color}`}>{metric.value}</p>
              </div>
            ))}
          </div>

          <div className="mt-2.5 grid grid-cols-[1.2fr_0.8fr] gap-2">
            <div className="rounded-lg border border-white/10 bg-white/[0.05] p-2.5">
              <div className="flex items-center justify-between text-[9px] text-white/55">
                <span>Revenue flow</span>
                <Activity className="h-3 w-3 text-cyan-200" />
              </div>
              <div className="mt-3 flex h-12 items-end gap-1">
                {[38, 55, 44, 78, 58, 88, 69, 100, 76, 94].map((height, index) => (
                  <span
                    key={index}
                    className="flex-1 rounded-t-sm bg-gradient-to-t from-cyan-400/35 to-cyan-200"
                    style={{ height: `${height}%` }}
                  />
                ))}
              </div>
            </div>
            <div className="rounded-lg border border-white/10 bg-white/[0.05] p-2.5">
              <div className="flex items-center gap-1 text-[9px] text-white/55">
                <Sparkles className="h-3 w-3 text-amber-200" />
                AI insight
              </div>
              <p className="mt-2 text-[9px] leading-relaxed text-white/80">
                Demand is trending up. Reorder 3 SKUs this week.
              </p>
              <div className="mt-2 flex items-center gap-1 text-[8px] text-emerald-200">
                <Check className="h-2.5 w-2.5" />
                Based on your data
              </div>
            </div>
          </div>
          <span className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/10" />
        </div>
      </div>

      <div className="absolute right-[2%] top-[12%] hidden animate-float-x sm:block">
        <div className="flex items-center gap-2 rounded-xl border border-white/20 bg-slate-900/75 px-3 py-2 shadow-2xl backdrop-blur-xl [transform:translateZ(65px)_rotateY(-8deg)]">
          <span className="grid size-8 place-items-center rounded-lg bg-emerald-400/15 text-emerald-200">
            <Truck className="h-4 w-4" />
          </span>
          <span>
            <span className="block text-[9px] text-white/50">Shipments</span>
            <span className="block text-xs font-semibold text-white">On schedule</span>
          </span>
        </div>
      </div>

      <div className="absolute bottom-[5%] left-[2%] hidden animate-float [animation-delay:1s] sm:block">
        <div className="flex items-center gap-2 rounded-xl border border-white/20 bg-slate-900/75 px-3 py-2 shadow-2xl backdrop-blur-xl [transform:translateZ(80px)_rotateY(8deg)]">
          <span className="grid size-8 place-items-center rounded-lg bg-violet-400/15 text-violet-200">
            <Bot className="h-4 w-4" />
          </span>
          <span>
            <span className="block text-[9px] text-white/50">Tradora AI</span>
            <span className="block text-xs font-semibold text-white">Ready to assist</span>
          </span>
        </div>
      </div>

      <span className="absolute left-[14%] top-[18%] size-2 animate-pulse rounded-full bg-cyan-200 shadow-[0_0_18px_5px] shadow-cyan-200/40" />
      <span className="absolute bottom-[18%] right-[14%] size-1.5 animate-pulse rounded-full bg-amber-200 shadow-[0_0_16px_4px] shadow-amber-200/40 [animation-delay:1.2s]" />
    </div>
  );
}

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-background lg:flex-row">
      <aside className="relative flex min-h-[190px] shrink-0 flex-col overflow-hidden bg-gradient-to-br from-[#07152f] via-[#123e91] to-primary-dark px-5 py-4 text-primary-foreground sm:min-h-[220px] sm:px-8 lg:min-h-screen lg:w-[48%] lg:px-12 lg:py-8">
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-[0.16] [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="pointer-events-none absolute -right-16 top-1/4 h-72 w-72 animate-aurora rounded-full bg-cyan-300/20 blur-3xl" />
        <div className="pointer-events-none absolute -left-10 bottom-0 h-64 w-64 animate-aurora rounded-full bg-accent/25 blur-3xl [animation-delay:-7s]" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.07]" />

        <Link href="/" className="relative z-10 flex w-fit items-center">
          <BrandLogo size="md" textClassName="text-lg text-primary-foreground" />
        </Link>

        <div className="relative z-10 mt-auto hidden max-w-xl lg:my-auto lg:block">
          <div className="max-w-lg">
            <p className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-3 py-1 text-[11px] font-medium tracking-wide text-cyan-50">
              <Sparkles className="h-3.5 w-3.5 text-cyan-200" />
              Your supply chain, in one clear view
            </p>
            <h2 className="text-balance text-3xl font-bold leading-tight tracking-tight xl:text-4xl">
              The intelligent workspace for modern supply chains.
            </h2>
            <p className="mt-4 max-w-md text-sm text-primary-foreground/80">
              Unify suppliers, inventory, orders, shipments, and finance across Bangladesh and the
              United States — with AI insights on top.
            </p>
          </div>
          <AuthArtwork />
          <ul className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
            {VALUE_PROPS.map((v) => {
              const Icon = v.icon;
              return (
                <li key={v.title} className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/10">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-primary-foreground">
                      {v.title}
                    </span>
                    <span className="block truncate text-[10px] text-primary-foreground/65">
                      {v.text}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="pointer-events-none absolute right-3 top-10 h-[130px] w-[205px] sm:right-8 sm:top-9 sm:h-[155px] sm:w-[245px] lg:hidden">
          <div className="absolute inset-0 animate-spin-slow rounded-full border border-dashed border-white/25" />
          <div className="absolute inset-3 animate-spin-reverse rounded-full border border-white/15" />
          <div className="absolute inset-0 grid place-items-center">
            <div className="grid size-16 animate-float place-items-center rounded-2xl border border-white/20 bg-white/10 shadow-xl backdrop-blur-xl [transform:rotateX(16deg)_rotateY(-18deg)]">
              <Boxes className="h-7 w-7 text-cyan-100" />
            </div>
          </div>
          <span className="absolute right-[12%] top-[18%] size-2 rounded-full bg-cyan-100 shadow-[0_0_16px_4px] shadow-cyan-100/50" />
        </div>

        <p className="relative z-10 hidden text-xs text-primary-foreground/60 lg:block">
          © {new Date().getFullYear()} Tradora — Multi-Tenant Supply Chain SaaS
        </p>
      </aside>

      <div className="relative flex min-h-[calc(100vh-190px)] min-w-0 flex-1 flex-col sm:min-h-[calc(100vh-220px)] lg:min-h-screen">
        <div className="absolute right-4 top-3 z-20 flex items-center gap-2 sm:right-8 sm:top-5">
            <LanguageToggle />
            <ThemeToggle />
        </div>

        <div className="flex flex-1 items-center justify-center px-4 py-10 pt-16 sm:px-8 lg:py-14">
          <div className="w-full max-w-md">
            <div className="surface-glow animate-fade-up rounded-2xl border border-border/70 bg-card/95 p-6 shadow-xl shadow-slate-950/5 backdrop-blur-xl sm:p-8">
              <div className="mb-6 space-y-1.5">
                <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
                <p className="text-sm text-muted-foreground">{subtitle}</p>
              </div>
              {children}
            </div>
            {footer && <div className="mt-6 text-center text-sm">{footer}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
