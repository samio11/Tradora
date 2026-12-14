"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  subtitle?: string;
  className?: string;
  textClassName?: string;
}

const SIZE_MAP = {
  sm: { box: "h-7 w-7" },
  md: { box: "h-8 w-8" },
  lg: { box: "h-12 w-12" },
};

/**
 * Tradora mark — a container truck rolling in the Cargo Amber identity.
 *
 * A burnt-amber tile (the same amber gradient as the buttons) carrying a
 * cream semi-truck with a loaded shipping container, a teal cab window as
 * the counterpoint, and two motion ticks reading as forward progress. Drawn
 * as chunky inline SVG so it stays legible down to 28px and crisp on every
 * surface. The gradient id is unique per instance to avoid duplicate-id
 * clashes when the logo appears more than once on a page.
 */
export function BrandLogo({
  size = "md",
  showText = true,
  subtitle,
  className,
  textClassName,
}: BrandLogoProps) {
  const gradientId = `tradora-logo-${useId().replace(/[:]/g, "")}`;

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg shadow-xs ring-1 ring-black/10",
          SIZE_MAP[size].box
        )}
      >
        <svg viewBox="0 0 32 32" className="h-full w-full" role="img" aria-label="Tradora">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ea580c" />
              <stop offset="1" stopColor="#9a3412" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" rx="9" fill={`url(#${gradientId})`} />

          {/* motion ticks */}
          <g fill="#fff7ed" opacity="0.42">
            <rect x="1.3" y="12.9" width="3.1" height="1.1" rx="0.55" />
            <rect x="0.9" y="15.6" width="3.7" height="1.1" rx="0.55" />
          </g>

          <g stroke="#7c2d12" strokeOpacity="0.35" strokeWidth="0.5" strokeLinejoin="round">
            {/* container */}
            <rect x="5.5" y="9.6" width="13.6" height="8.6" rx="1.2" fill="#fff7ed" />
            {/* cab */}
            <path
              d="M19.3 18.2 L19.3 13 Q19.3 12.6 19.7 12.6 L23.2 12.6 L26.5 15.7 L26.5 18.2 Z"
              fill="#fff7ed"
            />
          </g>

          {/* container seams */}
          <g stroke="#c2410c" strokeOpacity="0.42" strokeWidth="0.7" strokeLinecap="round">
            <line x1="10" y1="10.4" x2="10" y2="17.4" />
            <line x1="14.6" y1="10.4" x2="14.6" y2="17.4" />
          </g>

          {/* cab window */}
          <path d="M23.6 13.1 L25.9 15.4 L23.6 15.4 Z" fill="#14b8a6" />

          {/* chassis + wheels */}
          <rect x="8" y="18.1" width="17.2" height="1.2" rx="0.5" fill="#7c2d12" opacity="0.42" />
          <g fill="#6b2410">
            <circle cx="11.5" cy="19.6" r="2.5" />
            <circle cx="24.5" cy="19.6" r="2.5" />
          </g>
          <g fill="#fff7ed" fillOpacity="0.92">
            <circle cx="11.5" cy="19.6" r="1" />
            <circle cx="24.5" cy="19.6" r="1" />
          </g>

          {/* ground line */}
          <rect x="5.5" y="22.4" width="21" height="1" rx="0.5" fill="#fff7ed" opacity="0.16" />
        </svg>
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
