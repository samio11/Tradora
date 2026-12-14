import { Role } from "@prisma/client";

export const ROLES: Record<Role, Role> = {
  OWNER: "OWNER",
  ADMIN: "ADMIN",
  MANAGER: "MANAGER",
  STAFF: "STAFF",
};

export const ROLE_HIERARCHY: Record<Role, number> = {
  OWNER: 4,
  ADMIN: 3,
  MANAGER: 2,
  STAFF: 1,
};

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

export const ROLE_PERMISSIONS: Record<Role, Set<Permission>> = {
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
    "order:approve",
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

export const MARKET_DEFAULTS = {
  BD: {
    country: "Bangladesh",
    countryCode: "BD",
    currency: "BDT" as const,
    currencySymbol: "৳",
    timezone: "Asia/Dhaka",
    phonePrefix: "+880",
    paymentMethods: ["BKASH", "NAGAD", "BANK_TRANSFER", "CASH"] as const,
  },
  US: {
    country: "United States",
    countryCode: "US",
    currency: "USD" as const,
    currencySymbol: "$",
    timezone: "America/New_York",
    phonePrefix: "+1",
    paymentMethods: ["STRIPE", "BANK_TRANSFER", "CARD", "CASH"] as const,
  },
};
