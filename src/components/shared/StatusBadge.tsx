"use client";

import { cn } from "@/lib/utils";

type Tone = "success" | "warning" | "info" | "teal" | "danger" | "neutral";

const TONE_CLASS: Record<Tone, string> = {
  success: "bg-success/10 text-success border-success/20",
  warning: "bg-warning/10 text-warning border-warning/20",
  info: "bg-info/10 text-info border-info/20",
  teal: "bg-accent/10 text-accent border-accent/20",
  danger: "bg-destructive/10 text-destructive border-destructive/20",
  neutral: "bg-muted text-muted-foreground border-border",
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

export function StatusBadge({
  status,
  className,
}: {
  status?: string | null;
  className?: string;
}) {
  if (status === undefined || status === null || status === "") {
    return <span className="text-muted-foreground">—</span>;
  }
  const key = String(status).toUpperCase();
  const tone = STATUS_TONES[key] ?? "neutral";
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-wide",
        TONE_CLASS[tone],
        className
      )}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-70" />
      {String(status).replace(/_/g, " ")}
    </span>
  );
}
