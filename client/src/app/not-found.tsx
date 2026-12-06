"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Compass, Home } from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  const router = useRouter();

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-4 py-16">
      {/* Backdrop */}
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_72%)]" />
      <div className="pointer-events-none absolute -left-20 top-10 h-80 w-80 animate-float-slow rounded-full bg-primary/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-10 h-80 w-80 animate-float-slow rounded-full bg-accent/20 blur-3xl [animation-delay:2s]" />

      <div className="relative z-10 flex w-full max-w-xl flex-col items-center text-center">
        <BrandLogo size="lg" showText />

        {/* Floating 404 */}
        <div className="relative mt-10">
          <span
            aria-hidden
            className="absolute inset-0 select-none whitespace-nowrap text-8xl font-black leading-none tracking-tighter text-primary/15 blur-2xl sm:text-[10rem]"
          >
            404
          </span>
          <span className="relative block animate-float whitespace-nowrap text-8xl font-black leading-none tracking-tighter text-gradient sm:text-[10rem]">
            404
          </span>

          {/* Floating compass chip */}
          <div className="absolute -right-6 -top-8 hidden animate-float [animation-delay:1s] sm:block">
            <div className="grid h-14 w-14 rotate-12 place-items-center rounded-2xl bg-card shadow-xl ring-1 ring-border/60">
              <Compass className="h-6 w-6 animate-spin-slow text-primary" />
            </div>
          </div>
        </div>

        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          This page could not be <span className="text-gradient">found</span>
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
          The page you are looking for does not exist or may have been moved. Let&apos;s get you
          back on track.
        </p>

        <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">
          <Button asChild className="h-11 gap-2 rounded-xl px-6 shadow-lg shadow-primary/25 transition-transform hover:-translate-y-0.5">
            <Link href="/dashboard">
              <Home className="h-4 w-4" />
              Back to Dashboard
            </Link>
          </Button>
          <Button
            variant="outline"
            onClick={() => router.back()}
            className="h-11 gap-2 rounded-xl px-6"
          >
            <ArrowLeft className="h-4 w-4" />
            Go Back
          </Button>
        </div>
      </div>
    </div>
  );
}
