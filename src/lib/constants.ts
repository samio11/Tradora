export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";

export type OrgRole = "OWNER" | "ADMIN" | "MANAGER" | "STAFF";

export type Permission =
  | "org:read"
  | "org:update"
  | "org:delete"
  | "org:manage_members"
  | "org:invite"
  | "team:read"
  | "supplier:read"
  | "supplier:write"
  | "supplier:delete"
  | "customer:read"
  | "customer:write"
  | "customer:delete"
  | "catalog:read"
  | "catalog:write"
  | "catalog:delete"
  | "category:write"
  | "warehouse:read"
  | "warehouse:write"
  | "warehouse:delete"
  | "inventory:read"
  | "inventory:value"
  | "inventory:adjust"
  | "inventory:transfer"
  | "order:receive"
  | "order:read"
  | "order:write"
  | "order:update_assigned"
  | "order:approve"
  | "order:delete"
  | "shipment:read"
  | "shipment:create"
  | "shipment:update"
  | "shipment:update_assigned"
  | "shipment:write"
  | "transaction:read"
  | "transaction:write"
  | "analytics:operational"
  | "analytics:financial"
  | "analytics:read"
  | "notification:read"
  | "notification:manage"
  | "document:read"
  | "task:read"
  | "task:manage"
  | "task:update_assigned"
  | "ai:chat"
  | "ai:documents_write"
  | "ai:documents_delete";

const ALL_PERMISSIONS: Permission[] = [
  "org:read",
  "org:update",
  "org:delete",
  "org:manage_members",
  "org:invite",
  "team:read",
  "supplier:read",
  "supplier:write",
  "supplier:delete",
  "customer:read",
  "customer:write",
  "customer:delete",
  "catalog:read",
  "catalog:write",
  "catalog:delete",
  "category:write",
  "warehouse:read",
  "warehouse:write",
  "warehouse:delete",
  "inventory:read",
  "inventory:value",
  "inventory:adjust",
  "inventory:transfer",
  "order:receive",
  "order:read",
  "order:write",
  "order:update_assigned",
  "order:approve",
  "order:delete",
  "shipment:read",
  "shipment:create",
  "shipment:update",
  "shipment:update_assigned",
  "shipment:write",
  "transaction:read",
  "transaction:write",
  "analytics:operational",
  "analytics:financial",
  "analytics:read",
  "notification:read",
  "notification:manage",
  "document:read",
  "task:read",
  "task:manage",
  "task:update_assigned",
  "ai:chat",
  "ai:documents_write",
  "ai:documents_delete",
];

const ROLE_PERMISSIONS: Record<OrgRole, Set<Permission>> = {
  OWNER: new Set(ALL_PERMISSIONS),
  ADMIN: new Set(ALL_PERMISSIONS.filter((p) => p !== "org:delete" && p !== "ai:chat")),
  MANAGER: new Set([
    "org:read",
    "team:read",
    "supplier:read",
    "supplier:write",
    "customer:read",
    "catalog:read",
    "catalog:write",
    "warehouse:read",
    "warehouse:write",
    "inventory:read",
    "inventory:value",
    "inventory:adjust",
    "inventory:transfer",
    "order:receive",
    "order:read",
    "order:write",
    "shipment:read",
    "shipment:create",
    "shipment:update",
    "analytics:operational",
    "notification:read",
    "document:read",
    "ai:chat",
    "ai:documents_write",
  ]),
  STAFF: new Set([
    "org:read",
    "team:read",
    "supplier:read",
    "customer:read",
    "catalog:read",
    "warehouse:read",
    "inventory:read",
    "order:read",
    "order:receive",
    "order:update_assigned",
    "shipment:read",
    "shipment:update_assigned",
    "analytics:operational",
    "notification:read",
    "document:read",
    "task:read",
    "task:update_assigned",
  ]),
};

export function hasPermission(role: OrgRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

const DASHBOARD_ROUTE_PERMISSIONS: Array<{
  path: string;
  anyOf: Permission[];
}> = [
  { path: "/dashboard/profile", anyOf: [] },
  { path: "/dashboard/notifications", anyOf: ["notification:read"] },
  { path: "/dashboard/analytics", anyOf: ["analytics:operational"] },
  { path: "/dashboard/ai-assistant", anyOf: ["ai:chat"] },
  { path: "/dashboard/documents", anyOf: ["document:read"] },
  { path: "/dashboard/organizations", anyOf: ["org:update"] },
  { path: "/dashboard/team", anyOf: ["org:invite", "org:manage_members"] },
  { path: "/dashboard/settings", anyOf: ["org:update"] },
  { path: "/dashboard/transactions", anyOf: ["transaction:read"] },
  { path: "/dashboard/suppliers", anyOf: ["supplier:read"] },
  { path: "/dashboard/customers", anyOf: ["customer:read"] },
  { path: "/dashboard/products", anyOf: ["catalog:read"] },
  { path: "/dashboard/categories", anyOf: ["catalog:read"] },
  { path: "/dashboard/warehouses", anyOf: ["warehouse:read"] },
  { path: "/dashboard/inventory", anyOf: ["inventory:read"] },
  { path: "/dashboard/purchase-orders", anyOf: ["order:read"] },
  { path: "/dashboard/sales-orders", anyOf: ["order:read"] },
  { path: "/dashboard/shipments", anyOf: ["shipment:read"] },
  { path: "/dashboard/tasks", anyOf: ["task:read"] },
  { path: "/dashboard", anyOf: ["analytics:operational"] },
];

export function canAccessDashboardRoute(
  pathname: string,
  role: OrgRole | null | undefined
): boolean {
  const normalizedPath = pathname.replace(/\/+$/, "") || "/";
  if (!role) return false;
  if (normalizedPath === "/dashboard/organizations" || normalizedPath.startsWith("/dashboard/organizations/")) return role === "OWNER";
  if (normalizedPath === "/dashboard/team" || normalizedPath.startsWith("/dashboard/team/")) return role === "OWNER" || role === "ADMIN";
  if (normalizedPath === "/dashboard/settings" || normalizedPath.startsWith("/dashboard/settings/")) return role === "OWNER" || role === "ADMIN";
  if (normalizedPath === "/dashboard/analytics" || normalizedPath.startsWith("/dashboard/analytics/")) return role === "OWNER" || role === "ADMIN" || role === "MANAGER";
  if (normalizedPath === "/dashboard/tasks" || normalizedPath.startsWith("/dashboard/tasks/")) return role === "STAFF";
  if (normalizedPath === "/dashboard/documents" || normalizedPath.startsWith("/dashboard/documents/")) return role !== "STAFF";
  if (role === "STAFF" && (normalizedPath.startsWith("/dashboard/categories") ||
      normalizedPath.startsWith("/dashboard/warehouses"))) return false;
  if (
    role === "STAFF" &&
    (normalizedPath.startsWith("/dashboard/suppliers") ||
      normalizedPath.startsWith("/dashboard/customers"))
  ) {
    return false;
  }
  const rule = DASHBOARD_ROUTE_PERMISSIONS.find(
    ({ path }) =>
      normalizedPath === path ||
      (path !== "/dashboard" && normalizedPath.startsWith(`${path}/`))
  );

  if (!rule) return false;
  if (normalizedPath === "/dashboard/profile") return true;
  return rule.anyOf.some((permission) => hasPermission(role, permission));
}

export function formatCurrency(amount: string | number | null | undefined, currency: "BDT" | "USD" = "BDT"): string {
  const numeric = Number(amount ?? 0);
  if (Number.isNaN(numeric)) return currency === "BDT" ? "৳0.00" : "$0.00";
  if (currency === "BDT") {
    return `৳${numeric.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `$${numeric.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const PAYMENT_METHODS = [
  { value: "BKASH", label: "bKash (BD)", market: "BD" },
  { value: "NAGAD", label: "Nagad (BD)", market: "BD" },
  { value: "STRIPE", label: "Stripe (US)", market: "US" },
  { value: "BANK_TRANSFER", label: "Bank Transfer", market: "BOTH" },
  { value: "CARD", label: "Credit / Debit Card", market: "BOTH" },
  { value: "CASH", label: "Cash", market: "BOTH" },
  { value: "OTHER", label: "Other", market: "BOTH" },
] as const;

export const MARKET_PRESETS = {
  Bangladesh: {
    country: "Bangladesh",
    currency: "BDT" as const,
    timezone: "Asia/Dhaka",
    phonePlaceholder: "+8801711000000",
    defaultTaxRate: 7.5,
  },
  "United States": {
    country: "United States",
    currency: "USD" as const,
    timezone: "America/New_York",
    phonePlaceholder: "+12125550199",
    defaultTaxRate: 8.25,
  },
};
