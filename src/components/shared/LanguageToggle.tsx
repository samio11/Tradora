"use client";

import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { useLocale } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useUser } from "@/context/UserContext";
import { useUpdateProfileMutation } from "@/store/api/tradoraApi";

export function LanguageToggle() {
  const locale = useLocale();
  const router = useRouter();
  const { user } = useUser();
  const [updateProfile] = useUpdateProfileMutation();

  const changeLanguage = async (nextLocale: "en" | "bn") => {
    document.cookie = `TRADORA_LOCALE=${nextLocale}; path=/; max-age=31536000; SameSite=Lax`;
    if (user) {
      try {
        await updateProfile({ preferredLanguage: nextLocale }).unwrap();
      } catch {
        // Cookie still persists locale locally
      }
    }
    router.refresh();
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 px-2.5 text-xs font-medium"
          aria-label="Switch language"
        >
          <Languages className="h-3.5 w-3.5" />
          <span>{locale === "bn" ? "বাংলা" : "EN"}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => void changeLanguage("en")}
          className={locale === "en" ? "font-semibold text-primary" : ""}
        >
          English (EN)
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => void changeLanguage("bn")}
          className={locale === "bn" ? "font-semibold text-primary" : ""}
        >
          বাংলা (BN)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
