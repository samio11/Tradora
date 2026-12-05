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
  | "org:update"
  | "org:delete"
  | "org:manage_members"
  | "org:invite"
  | "supplier:read"
  | "supplier:write"
  | "supplier:delete"
  | "customer:read"
  | "customer:write"
  | "customer:delete"
  | "catalog:read"
  | "catalog:write"
  | "catalog:delete"
  | "warehouse:read"
  | "warehouse:write"
  | "warehouse:delete"
  | "inventory:read"
  | "inventory:adjust"
  | "inventory:transfer"
  | "order:read"
  | "order:write"
  | "order:approve"
  | "order:delete"
  | "shipment:read"
  | "shipment:write"
  | "transaction:read"
  | "transaction:write"
  | "analytics:read"
  | "ai:chat"
  | "ai:documents_write"
  | "ai:documents_delete";

const ALL_PERMISSIONS: Permission[] = [
  "org:update",
  "org:delete",
  "org:manage_members",
  "org:invite",
  "supplier:read",
  "supplier:write",
  "supplier:delete",
  "customer:read",
  "customer:write",
  "customer:delete",
  "catalog:read",
  "catalog:write",
  "catalog:delete",
  "warehouse:read",
  "warehouse:write",
  "warehouse:delete",
  "inventory:read",
  "inventory:adjust",
  "inventory:transfer",
  "order:read",
  "order:write",
  "order:approve",
  "order:delete",
  "shipment:read",
  "shipment:write",
  "transaction:read",
  "transaction:write",
  "analytics:read",
  "ai:chat",
  "ai:documents_write",
  "ai:documents_delete",
];

export const ROLE_PERMISSIONS: Record<Role, Set<Permission>> = {
  OWNER: new Set(ALL_PERMISSIONS),
  ADMIN: new Set(ALL_PERMISSIONS.filter((p) => p !== "org:delete")),
  MANAGER: new Set([
    "supplier:read",
    "supplier:write",
    "supplier:delete",
    "customer:read",
    "customer:write",
    "customer:delete",
    "catalog:read",
    "catalog:write",
    "catalog:delete",
    "warehouse:read",
    "warehouse:write",
    "inventory:read",
    "inventory:adjust",
    "inventory:transfer",
    "order:read",
    "order:write",
    "order:approve",
    "shipment:read",
    "shipment:write",
    "transaction:read",
    "transaction:write",
    "analytics:read",
    "ai:chat",
    "ai:documents_write",
    "ai:documents_delete",
  ]),
  STAFF: new Set([
    "supplier:read",
    "customer:read",
    "customer:write",
    "catalog:read",
    "warehouse:read",
    "inventory:read",
    "inventory:adjust",
    "order:read",
    "order:write",
    "shipment:read",
    "shipment:write",
    "transaction:read",
    "analytics:read",
    "ai:chat",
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
