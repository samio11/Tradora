import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import { canAccessDashboardRoute, formatCurrency, hasPermission } from "@/lib/constants";
import { getErrorMessage } from "@/store/api/tradoraApi";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { DataTable } from "@/components/shared/DataTable";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

vi.mock("next-intl", () => ({
  useTranslations: (ns: string) => (key: string, values?: Record<string, unknown>) => {
    const section = (enMessages as Record<string, Record<string, string>>)[ns] ?? {};
    let template = section[key] ?? key;
    if (values) {
      for (const [k, v] of Object.entries(values)) {
        template = template.replace(`{${k}}`, String(v));
      }
    }
    return template;
  },
}));

describe("Tradora Frontend Utilities & i18n", () => {
  it("formats BDT and USD currencies accurately", () => {
    expect(formatCurrency("12500.5", "BDT")).toBe("৳12,500.50");
    expect(formatCurrency(980, "USD")).toBe("$980.00");
    expect(formatCurrency(null, "BDT")).toBe("৳0.00");
  });

  it("enforces frontend RBAC permission matrix consistently with backend", () => {
    expect(hasPermission("OWNER", "org:delete")).toBe(true);
    expect(hasPermission("ADMIN", "org:delete")).toBe(false);
    expect(hasPermission("ADMIN", "org:manage_members")).toBe(true);
    expect(hasPermission("MANAGER", "order:approve")).toBe(false);
    expect(hasPermission("MANAGER", "transaction:read")).toBe(false);
    expect(hasPermission("STAFF", "shipment:update")).toBe(false);
    expect(hasPermission("STAFF", "shipment:update_assigned")).toBe(true);
    expect(hasPermission("STAFF", "order:approve")).toBe(false);
    expect(hasPermission("OWNER", "ai:chat")).toBe(true);
    expect(hasPermission("ADMIN", "ai:chat")).toBe(false);
    expect(hasPermission("MANAGER", "ai:chat")).toBe(true);
    expect(hasPermission("STAFF", "ai:chat")).toBe(false);
    expect(hasPermission("STAFF", "ai:documents_delete")).toBe(false);
    expect(hasPermission(null, "catalog:read")).toBe(false);
  });

  it("limits workspace routes and direct route access by role permissions", () => {
    expect(canAccessDashboardRoute("/dashboard/inventory", "MANAGER")).toBe(true);
    expect(canAccessDashboardRoute("/dashboard/purchase-orders", "MANAGER")).toBe(true);
    expect(canAccessDashboardRoute("/dashboard/organizations", "MANAGER")).toBe(false);
    expect(canAccessDashboardRoute("/dashboard/team", "MANAGER")).toBe(false);
    expect(canAccessDashboardRoute("/dashboard/settings", "STAFF")).toBe(false);
    expect(canAccessDashboardRoute("/dashboard/team", "ADMIN")).toBe(true);
    expect(canAccessDashboardRoute("/dashboard/profile", "STAFF")).toBe(true);
    expect(canAccessDashboardRoute("/dashboard/unknown", "OWNER")).toBe(false);
    expect(canAccessDashboardRoute("/dashboard/tasks", "MANAGER")).toBe(false);
    expect(canAccessDashboardRoute("/dashboard/tasks", "STAFF")).toBe(true);
    expect(canAccessDashboardRoute("/dashboard/documents", "STAFF")).toBe(false);
    expect(canAccessDashboardRoute("/dashboard/ai-assistant", "OWNER")).toBe(true);
    expect(canAccessDashboardRoute("/dashboard/ai-assistant", "MANAGER")).toBe(true);
    expect(canAccessDashboardRoute("/dashboard/ai-assistant", "ADMIN")).toBe(false);
    expect(canAccessDashboardRoute("/dashboard/ai-assistant", "STAFF")).toBe(false);
    expect(canAccessDashboardRoute("/dashboard/ai-assistant/history", "ADMIN")).toBe(false);
  });

  it("extracts readable validation and API errors", () => {
    expect(
      getErrorMessage({
        data: {
          message: "Validation Error",
          errorSources: [{ path: "sku", message: "SKU is required" }],
        },
      })
    ).toBe("sku: SKU is required");

    expect(getErrorMessage({ data: { message: "Insufficient stock" } })).toBe(
      "Insufficient stock"
    );
    expect(getErrorMessage(null, "Fallback")).toBe("Fallback");
  });

  it("maintains full key parity between English and Bangla translations", () => {
    const enSections = Object.keys(enMessages).sort();
    const bnSections = Object.keys(bnMessages).sort();
    expect(bnSections).toEqual(enSections);

    for (const section of enSections) {
      const enKeys = Object.keys((enMessages as Record<string, object>)[section]).sort();
      const bnKeys = Object.keys((bnMessages as Record<string, object>)[section]).sort();
      expect(bnKeys).toEqual(enKeys);
    }
  });
});

describe("Tradora Shared UI Components", () => {
  it("renders StatusBadge with formatted status label", () => {
    render(<StatusBadge status="PARTIALLY_RECEIVED" />);
    expect(screen.getByText("PARTIALLY RECEIVED")).toBeInTheDocument();
  });

  it("renders DataTable rows and pagination controls", () => {
    const onPageChange = vi.fn();
    render(
      <DataTable
        columns={[
          { accessorKey: "name", header: "Name" },
          { accessorKey: "sku", header: "SKU" },
        ]}
        data={[
          { name: "Cotton Yarn", sku: "YRN-01" },
          { name: "Denim Roll", sku: "DNM-02" },
        ]}
        meta={{ page: 1, limit: 10, total: 20, totalPages: 2 }}
        onPageChange={onPageChange}
      />
    );

    expect(screen.getByText("Cotton Yarn")).toBeInTheDocument();
    expect(screen.getByText("Denim Roll")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Next"));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("renders DataTable empty state when no data exists", () => {
    render(
      <DataTable
        columns={[{ accessorKey: "name", header: "Name" }]}
        data={[]}
        emptyTitle="No suppliers yet"
        emptyDescription="Add a supplier to continue."
      />
    );
    expect(screen.getByText("No suppliers yet")).toBeInTheDocument();
  });

  it("triggers ConfirmDialog confirmation callback", () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog open={true} onOpenChange={() => {}} onConfirm={onConfirm} />
    );
    fireEvent.click(screen.getByText("Confirm"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
