"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled UI error:", error);
  }, [error]);

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-4 py-16">
      {/* Backdrop */}
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_72%)]" />
      <div className="pointer-events-none absolute -left-24 top-1/4 h-80 w-80 animate-pulse-glow rounded-full bg-destructive/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-1/4 h-80 w-80 animate-pulse-glow rounded-full bg-primary/20 blur-3xl [animation-delay:1.2s]" />

      <div className="relative z-10 flex w-full max-w-lg flex-col items-center text-center">
        {/* 3D animated badge */}
        <div className="relative mb-9 grid h-28 w-28 place-items-center [perspective:1000px]">
          <div className="absolute inset-0 animate-spin-slow rounded-full border border-dashed border-destructive/30" />
          <div className="absolute -inset-5 animate-spin-reverse rounded-full border border-dashed border-primary/20" />
          <div className="absolute inset-0 animate-spin-slow">
            <span className="absolute left-1/2 top-0 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-destructive shadow-[0_0_18px_4px] shadow-destructive/50" />
          </div>

          <div className="relative grid h-28 w-28 animate-tilt place-items-center rounded-[28px] bg-gradient-to-br from-destructive via-destructive to-primary text-white shadow-2xl shadow-destructive/40 [transform-style:preserve-3d]">
            <AlertTriangle className="h-14 w-14 animate-shake drop-shadow-lg" />
            <span className="pointer-events-none absolute inset-0 rounded-[28px] ring-1 ring-inset ring-white/25" />
          </div>
        </div>

        <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-destructive/30 bg-destructive/10 px-3.5 py-1 text-xs font-medium text-destructive">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />
          Unexpected Error
        </span>

        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Something went <span className="text-gradient">wrong</span>
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
          {error.message || "An unexpected error occurred while rendering this page."}
        </p>

        {error.digest && (
          <p className="mt-2 font-mono text-[11px] text-muted-foreground/70">Ref: {error.digest}</p>
        )}

        <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">
          <Button
            onClick={reset}
            className="h-11 gap-2 rounded-xl px-6 shadow-lg shadow-primary/25 transition-transform hover:-translate-y-0.5"
          >
            <RefreshCw className="h-4 w-4" />
            Try Again
          </Button>
          <Button asChild variant="outline" className="h-11 gap-2 rounded-xl px-6">
            <Link href="/dashboard">
              <Home className="h-4 w-4" />
              Go to Dashboard
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
