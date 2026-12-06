"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Building2, Loader2, ShieldX } from "lucide-react";
import { useTranslations } from "next-intl";
import { AppSidebar } from "@/components/dashboard/AppSidebar";
import { FloatingAiAssistant } from "@/components/dashboard/FloatingAiAssistant";
import { TopBar } from "@/components/dashboard/TopBar";
import { Button } from "@/components/ui/button";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { useUser } from "@/context/UserContext";
import { canAccessDashboardRoute } from "@/lib/constants";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const tCommon = useTranslations("common");
  const { user, activeOrganization, memberRole, isLoading } = useUser();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace(`/login?redirectPath=${encodeURIComponent(pathname)}`);
    }
  }, [isLoading, pathname, router, user]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
          <span>{tCommon("loading")}</span>
        </div>
      </div>
    );
  }

  if (!user) return null;

  const routeDenied =
    !!activeOrganization &&
    !canAccessDashboardRoute(pathname, memberRole);

  if (routeDenied) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
        <div className="surface-glow w-full max-w-md rounded-2xl border border-border/70 bg-card p-8 text-center shadow-xl">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-warning/10 text-warning ring-1 ring-inset ring-warning/20">
            <ShieldX className="h-7 w-7" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-warning">
            {memberRole ? `${memberRole} access` : "Access restricted"}
          </p>
          <h1 className="mt-2 text-xl font-semibold tracking-tight">This route isn&apos;t available</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Your role in {activeOrganization.name} doesn&apos;t include access to this page.
          </p>
          <Button className="mt-6" asChild>
            <Link href="/dashboard">Return to Dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }

  const needsOrg =
    !activeOrganization &&
    pathname !== "/dashboard/organizations" &&
    pathname !== "/dashboard/profile";

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="flex min-h-screen flex-col bg-background">
        <TopBar />
        <main className="flex-1 p-4 sm:p-6 lg:p-7">
          {needsOrg ? (
            <div className="surface-glow mx-auto mt-12 max-w-md rounded-2xl border border-border/70 bg-card p-8 text-center shadow-lg">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-md">
                <Building2 className="h-7 w-7" />
              </div>
              <h2 className="text-lg font-semibold tracking-tight">{tCommon("selectOrgPrompt")}</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Create a Bangladesh (BDT) or United States (USD) organization workspace to manage
                your supply chain.
              </p>
              <Button className="mt-5" asChild>
                <Link href="/dashboard/organizations">{tCommon("createOrg")}</Link>
              </Button>
            </div>
          ) : (
            <div className="animate-fade-up">{children}</div>
          )}
        </main>
        <FloatingAiAssistant />
      </SidebarInset>
    </SidebarProvider>
  );
}
