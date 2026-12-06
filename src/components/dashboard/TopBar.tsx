"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Building2, Check, ChevronDown, LogOut, User } from "lucide-react";
import { useTranslations } from "next-intl";
import { useDispatch } from "react-redux";
import { toast } from "sonner";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { LanguageToggle } from "@/components/shared/LanguageToggle";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useUser } from "@/context/UserContext";
import { hasPermission } from "@/lib/constants";
import {
  getErrorMessage,
  useGetNotificationsQuery,
  useLogoutMutation,
  useSwitchOrganizationMutation,
} from "@/store/api/tradoraApi";
import { setActiveOrgContext } from "@/store/slices/appSlice";

export function TopBar() {
  const router = useRouter();
  const dispatch = useDispatch();
  const tCommon = useTranslations("common");
  const tAuth = useTranslations("auth");
  const { user, activeOrganization, organizations, memberRole } = useUser();
  const [switchOrg] = useSwitchOrganizationMutation();
  const [logout] = useLogoutMutation();
  const { data: notifData } = useGetNotificationsQuery(
    { limit: 5 },
    { skip: !activeOrganization }
  );

  const unreadCount = notifData?.data?.unreadCount ?? 0;

  const handleSwitchOrg = async (orgId: string, role: typeof memberRole) => {
    try {
      await switchOrg(orgId).unwrap();
      dispatch(setActiveOrgContext({ organizationId: orgId, role }));
      toast.success("Switched organization");
      router.refresh();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to switch organization"));
    }
  };

  const handleLogout = async () => {
    try {
      await logout().unwrap();
      dispatch(setActiveOrgContext({ organizationId: null, role: null }));
      toast.success(tAuth("logoutSuccess"));
      router.push("/login");
    } catch (err) {
      toast.error(getErrorMessage(err, "Sign out failed"));
    }
  };

  return (
    <header className="no-print sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border/70 bg-card/80 px-3 backdrop-blur-xl sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <SidebarTrigger className="size-8 text-muted-foreground hover:text-foreground" />
        <div className="hidden h-5 w-px bg-border sm:block" />
        {organizations.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-9 max-w-[240px] gap-2 rounded-lg border border-border/70 bg-card px-2.5 text-xs font-medium shadow-xs hover:border-primary/40 hover:bg-card"
              >
                <Building2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="truncate">{activeOrganization?.name ?? tCommon("switchOrg")}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-72">
              <DropdownMenuLabel className="text-xs text-muted-foreground">
                {tCommon("switchOrg")}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {organizations.map((m) => (
                <DropdownMenuItem
                  key={m.organization.id}
                  onClick={() => void handleSwitchOrg(m.organization.id, m.role)}
                  className="flex items-center justify-between gap-2 py-2 text-xs"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">{m.organization.name}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {m.organization.country} · {m.organization.currency} · {m.role}
                    </span>
                  </div>
                  {m.organization.id === activeOrganization?.id && (
                    <Check className="h-4 w-4 shrink-0 text-primary" />
                  )}
                </DropdownMenuItem>
              ))}
              {(!memberRole || hasPermission(memberRole, "org:update")) && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/dashboard/organizations" className="text-xs font-medium text-primary">
                      + {tCommon("createOrg")}
                    </Link>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {activeOrganization && memberRole && (
          <Badge
            variant="secondary"
            className="hidden border-primary/20 bg-primary/10 text-[11px] font-semibold text-primary sm:inline-flex"
          >
            {memberRole}
          </Badge>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <LanguageToggle />
        <ThemeToggle />

        <Button
          variant="ghost"
          size="icon"
          className="relative size-9 rounded-lg border border-border/70 bg-card shadow-xs hover:border-primary/40"
          asChild
        >
          <Link href="/dashboard/notifications" aria-label="Notifications">
            <Bell className="h-4 w-4 text-muted-foreground" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground shadow-sm">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </Link>
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-9 gap-2 rounded-lg border border-border/70 bg-card px-2 pl-1.5 text-xs shadow-xs hover:border-primary/40"
            >
              <UserAvatar
                name={user?.name}
                src={user?.image}
                className="size-6 rounded-md text-[10px]"
              />
              <span className="hidden max-w-[120px] truncate font-medium sm:inline">
                {user?.name ?? "Account"}
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <div className="flex items-center gap-2.5 py-0.5">
                <UserAvatar
                  name={user?.name}
                  src={user?.image}
                  className="size-9 rounded-xl text-sm"
                />
                <div className="flex min-w-0 flex-col">
                  <p className="truncate text-xs font-semibold">{user?.name}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{user?.email}</p>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/dashboard/profile">
                <User className="mr-2 h-4 w-4" />
                Profile & Preferences
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => void handleLogout()}
              className="text-destructive focus:text-destructive"
            >
              <LogOut className="mr-2 h-4 w-4" />
              {tCommon("logout")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
