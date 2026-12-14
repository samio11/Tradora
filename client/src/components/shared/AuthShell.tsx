"use client";

import Link from "next/link";
import React from "react";
import { BarChart3, Boxes, Bot, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { LanguageToggle } from "@/components/shared/LanguageToggle";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

const VALUE_PROPS = [
  { icon: Boxes, title: "Inventory in sync", text: "Stock visibility across every warehouse" },
  { icon: BarChart3, title: "Live intelligence", text: "Financials and trends in real time" },
  { icon: Bot, title: "AI that knows your business", text: "Answers grounded in your own data" },
  { icon: ShieldCheck, title: "Private by design", text: "Tenant isolation and precise access" },
];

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
    <div className="flex min-h-screen flex-col bg-background lg:flex-row">
      <aside className="relative flex shrink-0 flex-col overflow-hidden bg-[#171310] px-6 py-8 text-white sm:px-8 lg:w-[44%] lg:px-12 lg:py-10">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/25 blur-[100px]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-32 -left-16 h-72 w-72 rounded-full bg-accent/15 blur-[110px]"
        />
        <Link href="/" className="relative flex w-fit items-center">
          <BrandLogo size="md" textClassName="text-lg text-white" />
        </Link>

        <div className="relative mt-8 hidden max-w-md lg:my-auto lg:block">
          <h2 className="text-balance text-2xl font-semibold leading-snug tracking-tight xl:text-[1.75rem]">
            The intelligent workspace for modern supply chains.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-white/65">
            Unify suppliers, inventory, orders, shipments, and finance across Bangladesh and the
            United States — with AI insights on top.
          </p>

          <ul className="mt-8 grid gap-4">
            {VALUE_PROPS.map((v) => {
              const Icon = v.icon;
              return (
                <li key={v.title} className="flex min-w-0 items-start gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-md border border-white/10 bg-white/5 text-white/80">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-white">{v.title}</span>
                    <span className="block text-xs text-white/55">{v.text}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="relative mt-8 hidden text-xs text-white/45 lg:block">
          © {new Date().getFullYear()} Tradora — Multi-Tenant Supply Chain SaaS
        </p>
      </aside>

      <div className="relative flex min-w-0 flex-1 flex-col">
        <div className="absolute right-4 top-4 z-20 flex items-center gap-2 sm:right-6 sm:top-5">
          <LanguageToggle />
          <ThemeToggle />
        </div>

        <div className="flex flex-1 items-center justify-center px-4 py-12 sm:px-8">
          <div className="w-full max-w-md">
            <div className="rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8">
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
