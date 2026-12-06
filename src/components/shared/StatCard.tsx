"use client";

import React from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type Tone = "primary" | "success" | "warning" | "danger" | "info" | "accent";

const TONES: Record<Tone, string> = {
  primary: "bg-primary/10 text-primary ring-primary/15",
  success: "bg-success/10 text-success ring-success/15",
  warning: "bg-warning/15 text-warning ring-warning/20",
  danger: "bg-destructive/10 text-destructive ring-destructive/15",
  info: "bg-info/10 text-info ring-info/15",
  accent: "bg-accent/10 text-accent ring-accent/15",
};

export function StatCard({
  label,
  value,
  icon,
  hint,
  tone = "primary",
  trend,
  isLoading,
  className,
}: {
  label: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
  hint?: React.ReactNode;
  tone?: Tone;
  trend?: { value: string; direction: "up" | "down" };
  isLoading?: boolean;
  className?: string;
}) {
  return (
    <Card
      className={cn(
        "group relative overflow-hidden border-border/70 shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md",
        className
      )}
    >
      <div className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-primary/5 opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100" />
      <CardContent className="relative flex items-start justify-between gap-3 p-4">
        <div className="min-w-0 space-y-1.5">
          <p className="truncate text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          {isLoading ? (
            <Skeleton className="h-7 w-24" />
          ) : (
            <p className="num truncate text-2xl font-semibold tracking-tight">{value}</p>
          )}
          {(hint || trend) && (
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              {trend && (
                <span
                  className={cn(
                    "inline-flex items-center gap-0.5 font-medium",
                    trend.direction === "up" ? "text-success" : "text-destructive"
                  )}
                >
                  {trend.direction === "up" ? (
                    <ArrowUpRight className="h-3 w-3" />
                  ) : (
                    <ArrowDownRight className="h-3 w-3" />
                  )}
                  {trend.value}
                </span>
              )}
              {hint && <span className="truncate">{hint}</span>}
            </div>
          )}
        </div>
        {icon && (
          <div
            className={cn(
              "grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset transition-transform duration-300 group-hover:scale-105 [&_svg]:h-5 [&_svg]:w-5",
              TONES[tone]
            )}
          >
            {icon}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
