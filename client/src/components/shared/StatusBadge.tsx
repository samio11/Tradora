"use client";

import { cn } from "@/lib/utils";

type Tone = "success" | "warning" | "info" | "teal" | "danger" | "neutral";

const TONE_CLASS: Record<Tone, string> = {
  success:
    "bg-emerald-500/12 text-emerald-700 border-emerald-500/25 dark:text-emerald-400",
  warning: "bg-amber-500/12 text-amber-700 border-amber-500/25 dark:text-amber-400",
  info: "bg-blue-500/12 text-blue-700 border-blue-500/25 dark:text-blue-400",
  teal: "bg-teal-500/12 text-teal-700 border-teal-500/25 dark:text-teal-400",
  danger: "bg-red-500/12 text-red-700 border-red-500/25 dark:text-red-400",
  neutral: "bg-slate-500/12 text-slate-600 border-slate-500/25 dark:text-slate-300",
};

const STATUS_TONES: Record<string, Tone> = {
  ACTIVE: "success",
  COMPLETED: "success",
  RECEIVED: "success",
  DELIVERED: "success",
  PAID: "success",
  PROCESSED: "success",
  ACCEPTED: "success",
  INCOME: "success",
  APPROVED: "success",

  PENDING: "warning",
  PROCESSING: "warning",
  PREPARING: "warning",
  PARTIALLY_RECEIVED: "warning",
  PARTIAL: "warning",

  CONFIRMED: "info",
  ORDERED: "info",
  IN_TRANSIT: "info",
  DRAFT: "neutral",
  INACTIVE: "neutral",
  ARCHIVED: "neutral",
  EXPIRED: "neutral",
  CANCELLED: "neutral",

  OUT_FOR_DELIVERY: "teal",
  SHIPPED: "teal",

  FAILED: "danger",
  RETURNED: "danger",
  UNPAID: "danger",
  EXPENSE: "danger",
  OVERDUE: "danger",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const key = status.toUpperCase();
  const tone = STATUS_TONES[key] ?? "neutral";
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-[3px] text-[11px] font-medium tracking-wide",
        TONE_CLASS[tone],
        className
      )}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-70" />
      {status.replace(/_/g, " ")}
    </span>
  );
}
