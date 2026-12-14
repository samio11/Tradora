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
        <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-lg bg-warning/10 text-warning">
            <ShieldX className="h-6 w-6" />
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
            <div className="mx-auto mt-12 max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-sm">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Building2 className="h-6 w-6" />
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
