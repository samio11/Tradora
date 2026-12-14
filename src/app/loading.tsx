"use client";

import { Loader2 } from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";

export default function Loading() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
      <div className="flex flex-col items-center">
        <BrandLogo size="lg" showText={false} />

        <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <span>Loading Tradora</span>
        </div>
      </div>
    </div>
  );
}
