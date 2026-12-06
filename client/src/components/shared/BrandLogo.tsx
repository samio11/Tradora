"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  subtitle?: string;
  className?: string;
  textClassName?: string;
}

const SIZE_MAP = {
  sm: { px: 28, box: "h-7 w-7" },
  md: { px: 34, box: "h-8 w-8" },
  lg: { px: 48, box: "h-12 w-12" },
};

export function BrandLogo({
  size = "md",
  showText = true,
  subtitle,
  className,
  textClassName,
}: BrandLogoProps) {
  const { px, box } = SIZE_MAP[size];

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-0.5 ring-1 ring-border/60 shadow-xs",
          box
        )}
      >
        <Image
          src="/logo.png"
          alt="Tradora Logo"
          width={px}
          height={px}
          className="h-full w-full object-contain"
          priority
        />
      </span>
      {showText && (
        <span className="flex flex-col overflow-hidden text-left">
          <span className={cn("truncate font-semibold tracking-tight", textClassName)}>
            Tradora
          </span>
          {subtitle && (
            <span className="truncate text-[11px] font-normal text-muted-foreground">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
