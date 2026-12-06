"use client";

import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

interface UserAvatarProps {
  name?: string | null;
  src?: string | null;
  className?: string;
  iconOnly?: boolean;
}

export function UserAvatar({
  name,
  src,
  className,
  iconOnly = false,
}: UserAvatarProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const initial = name?.trim().charAt(0).toUpperCase() || "";

  useEffect(() => {
    setImageFailed(false);
  }, [src]);

  return (
    <span
      role="img"
      aria-label={name ? `${name} avatar` : "User avatar"}
      className={cn(
        "relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-primary/15 via-primary/10 to-accent/20 text-primary ring-1 ring-inset ring-border/60",
        className
      )}
    >
      {src && !imageFailed ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setImageFailed(true)}
        />
      ) : iconOnly || !initial ? (
        <UserRound className="h-1/2 w-1/2" aria-hidden="true" />
      ) : (
        <span className="select-none text-sm font-semibold" aria-hidden="true">
          {initial}
        </span>
      )}
    </span>
  );
}
