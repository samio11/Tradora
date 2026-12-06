"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  Bot,
  Boxes,
  Building2,
  ClipboardList,
  CreditCard,
  FileText,
  FolderTree,
  LayoutDashboard,
  Package,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Truck,
  UserCheck,
  Users,
  UserSquare2,
  Warehouse,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { useUser } from "@/context/UserContext";
import { OrgRole, canAccessDashboardRoute } from "@/lib/constants";

export function AppSidebar() {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const { activeOrganization, memberRole } = useUser();
  const canAccessRoute = (href: string) => canAccessDashboardRoute(href, memberRole);

  const allGroups = [
    {
      label: t("overview"),
      items: [
        { href: "/dashboard", label: t(memberRole === "STAFF" ? "myDashboard" : "dashboard"), icon: LayoutDashboard, roles: ["OWNER", "ADMIN", "MANAGER", "STAFF"] },
      ],
    },
    {
      label: t("operations"),
      items: [
        { href: "/dashboard/suppliers", label: t("suppliers"), icon: Truck, roles: ["OWNER", "ADMIN", "MANAGER"] },
        { href: "/dashboard/customers", label: t("customers"), icon: UserCheck, roles: ["OWNER", "ADMIN", "MANAGER"] },
        { href: "/dashboard/products", label: t("products"), icon: Package, roles: ["OWNER", "ADMIN", "MANAGER", "STAFF"] },
        { href: "/dashboard/categories", label: t("categories"), icon: FolderTree, roles: ["OWNER", "ADMIN", "MANAGER"] },
        { href: "/dashboard/warehouses", label: t("warehouses"), icon: Warehouse, roles: ["OWNER", "ADMIN", "MANAGER"] },
        { href: "/dashboard/inventory", label: t("inventory"), icon: Boxes, roles: ["OWNER", "ADMIN", "MANAGER", "STAFF"] },
      ],
    },
    {
      label: t("ordersFinance"),
      items: [
        { href: "/dashboard/purchase-orders", label: t(memberRole === "STAFF" ? "myPurchaseOrders" : "purchaseOrders"), icon: ShoppingBag, roles: ["OWNER", "ADMIN", "MANAGER", "STAFF"] },
        { href: "/dashboard/sales-orders", label: t(memberRole === "STAFF" ? "mySalesOrders" : "salesOrders"), icon: ShoppingCart, roles: ["OWNER", "ADMIN", "MANAGER", "STAFF"] },
        { href: "/dashboard/shipments", label: t(memberRole === "STAFF" ? "myShipments" : "shipments"), icon: Truck, roles: ["OWNER", "ADMIN", "MANAGER", "STAFF"] },
        { href: "/dashboard/transactions", label: t("transactions"), icon: CreditCard, roles: ["OWNER", "ADMIN"] },
      ],
    },
    {
      label: t("workspace"),
      items: [
        { href: "/dashboard/analytics", label: t(memberRole === "MANAGER" ? "operationalReports" : "analytics"), icon: BarChart3, roles: ["OWNER", "ADMIN", "MANAGER"] },
        { href: "/dashboard/ai-assistant", label: t("aiAssistant"), icon: Bot, roles: ["OWNER", "MANAGER"] },
        { href: "/dashboard/documents", label: t("documents"), icon: FileText, roles: ["OWNER", "ADMIN", "MANAGER"] },
        { href: "/dashboard/team", label: t("team"), icon: Users, roles: ["OWNER", "ADMIN"] },
        { href: "/dashboard/notifications", label: t("notifications"), icon: Bell, roles: ["OWNER", "ADMIN", "MANAGER", "STAFF"] },
        { href: "/dashboard/organizations", label: t("organizations"), icon: Building2, roles: ["OWNER"] },
        { href: "/dashboard/settings", label: t(memberRole === "ADMIN" ? "operationalSettings" : "settings"), icon: Settings, roles: ["OWNER", "ADMIN"] },
        { href: "/dashboard/tasks", label: t("myTasks"), icon: ClipboardList, roles: ["STAFF"] },
        { href: "/dashboard/profile", label: t("profile"), icon: UserSquare2, roles: ["OWNER", "ADMIN", "MANAGER", "STAFF"] },
      ],
    },
  ];
  const groups = allGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          !!memberRole &&
          (item.roles as OrgRole[]).includes(memberRole) &&
          canAccessRoute(item.href)
      ),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <Sidebar collapsible="icon" className="no-print border-r border-sidebar-border/80">
      <SidebarHeader className="border-b border-sidebar-border/80 px-3 py-3.5">
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 rounded-lg font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <BrandLogo size="md" showText={false} className="shrink-0" />
          <div className="flex min-w-0 flex-col overflow-hidden group-data-[collapsible=icon]:hidden">
            <span className="truncate text-sm font-semibold tracking-tight text-sidebar-foreground">
              Tradora
            </span>
            <span className="truncate text-[11px] font-normal text-muted-foreground">
              {activeOrganization?.name ?? "No Workspace"}
            </span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent className="gap-1 py-2">
        {groups.map((group) => {
          const visibleItems = group.items;
          if (visibleItems.length === 0) return null;
          return (
            <SidebarGroup key={group.label} className="py-1">
              <SidebarGroupLabel className="text-[11px] font-semibold tracking-wider text-muted-foreground/80 uppercase">
                {group.label}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const active =
                      item.href === "/dashboard"
                        ? pathname === "/dashboard"
                        : pathname.startsWith(item.href);
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton
                          asChild
                          isActive={active}
                          tooltip={item.label}
                          className="relative h-9 rounded-lg px-3 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-primary/10 data-[active=true]:font-semibold data-[active=true]:text-primary dark:data-[active=true]:bg-primary/15 dark:data-[active=true]:text-primary"
                        >
                          <Link href={item.href}>
                            {active && (
                              <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" />
                            )}
                            <Icon className="h-4 w-4" />
                            <span>{item.label}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border/80 p-3 group-data-[collapsible=icon]:hidden">
        {activeOrganization ? (
          <div className="flex items-center justify-between rounded-lg bg-sidebar-accent/60 px-3 py-2 text-[11px] text-muted-foreground">
            <span className="truncate font-medium">{activeOrganization.country}</span>
            <span className="rounded-md bg-background px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground shadow-xs">
              {activeOrganization.currency}
            </span>
          </div>
        ) : (
          <span className="text-[11px] text-muted-foreground">Select workspace</span>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
