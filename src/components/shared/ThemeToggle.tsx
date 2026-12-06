"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useUser } from "@/context/UserContext";
import { useUpdateProfileMutation } from "@/store/api/tradoraApi";

export function ThemeToggle() {
  const { setTheme, theme } = useTheme();
  const t = useTranslations("common");
  const { user } = useUser();
  const [updateProfile] = useUpdateProfileMutation();

  const handleSelect = async (nextTheme: "light" | "dark" | "system") => {
    setTheme(nextTheme);
    if (user) {
      try {
        await updateProfile({ preferredTheme: nextTheme }).unwrap();
      } catch {
        // Theme already saved by next-themes
      }
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" className="h-8 w-8" aria-label="Toggle theme">
          <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => void handleSelect("light")}
          className={theme === "light" ? "font-semibold text-primary" : ""}
        >
          <Sun className="mr-2 h-4 w-4" />
          {t("light")}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => void handleSelect("dark")}
          className={theme === "dark" ? "font-semibold text-primary" : ""}
        >
          <Moon className="mr-2 h-4 w-4" />
          {t("dark")}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => void handleSelect("system")}
          className={theme === "system" ? "font-semibold text-primary" : ""}
        >
          <Monitor className="mr-2 h-4 w-4" />
          {t("system")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
