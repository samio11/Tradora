"use client";

import { BrandLogo } from "@/components/shared/BrandLogo";

export default function Loading() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-4">
      {/* Backdrop */}
      <div className="pointer-events-none absolute inset-0 bg-dots opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
      <div className="pointer-events-none absolute inset-0 grid place-items-center">
        <div className="h-96 w-96 animate-pulse-glow rounded-full bg-primary/20 blur-3xl" />
      </div>

      <div className="relative z-10 flex flex-col items-center">
        {/* Orbiting logo */}
        <div className="relative grid h-32 w-32 place-items-center">
          <span className="absolute inset-0 animate-spin-slow rounded-full border border-dashed border-primary/30" />
          <span className="absolute inset-3 animate-spin-reverse rounded-full border border-dashed border-accent/40" />
          <span className="absolute inset-0 animate-spin-slow">
            <span className="absolute left-1/2 top-0 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-[0_0_16px_3px] shadow-primary/60" />
          </span>
          <span className="absolute inset-3 animate-spin-reverse">
            <span className="absolute left-1/2 top-0 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent shadow-[0_0_14px_3px] shadow-accent/60" />
          </span>

          <div className="grid h-16 w-16 place-items-center rounded-2xl bg-card/80 shadow-lg ring-1 ring-border/60 backdrop-blur">
            <BrandLogo size="lg" showText={false} />
          </div>
        </div>

        <h2 className="mt-8 text-lg font-semibold tracking-tight">
          Loading <span className="text-gradient">Tradora</span>
        </h2>

        {/* Indeterminate progress bar */}
        <div className="relative mt-5 h-1.5 w-56 overflow-hidden rounded-full bg-muted">
          <div className="absolute inset-y-0 w-2/5 animate-loading rounded-full bg-gradient-to-r from-primary to-accent" />
        </div>

        <div className="mt-3 flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <span>Preparing your workspace</span>
          <span className="flex gap-1">
            <span className="h-1 w-1 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
            <span className="h-1 w-1 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
            <span className="h-1 w-1 animate-bounce rounded-full bg-muted-foreground" />
          </span>
        </div>
      </div>
    </div>
  );
}
