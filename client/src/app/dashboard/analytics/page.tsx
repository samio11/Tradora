"use client";

import { useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import {
  Activity,
  Award,
  BarChart3,
  PackagePlus,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/DataTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionCard } from "@/components/shared/SectionCard";
import { StatCard } from "@/components/shared/StatCard";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useUser } from "@/context/UserContext";
import { formatCurrency, hasPermission } from "@/lib/constants";
import {
  getErrorMessage,
  useGenerateProcurementPOMutation,
  useGetActivitiesQuery,
  useGetInventoryValuationQuery,
  useGetReorderSuggestionsQuery,
  useGetSupplierPerformanceQuery,
  useGetSuppliersQuery,
  useGetWarehousesQuery,
} from "@/store/api/tradoraApi";
import { ReorderSuggestion, SupplierPerformanceItem } from "@/types";

export default function AnalyticsPage() {
  const t = useTranslations("modules");
  const tCommon = useTranslations("common");
  const { activeOrganization, memberRole } = useUser();
  const currency = activeOrganization?.currency ?? "BDT";
  const canCreatePO = hasPermission(memberRole, "order:write");

  const { data: reorderData, isLoading: loadingReorder } = useGetReorderSuggestionsQuery(undefined, {
    skip: !activeOrganization,
  });
  const { data: perfData, isLoading: loadingPerf } = useGetSupplierPerformanceQuery(undefined, {
    skip: !activeOrganization,
  });
  const { data: valuationData, isLoading: loadingVal } = useGetInventoryValuationQuery(undefined, {
    skip: !activeOrganization,
  });
  const { data: activitiesData, isLoading: loadingAct } = useGetActivitiesQuery(
    { limit: 15 },
    { skip: !activeOrganization }
  );
  const { data: suppliersData } = useGetSuppliersQuery({ limit: 100 }, { skip: !activeOrganization });
  const { data: warehousesData } = useGetWarehousesQuery({ limit: 100 }, { skip: !activeOrganization });

  const [generatePO, { isLoading: generating }] = useGenerateProcurementPOMutation();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [poOpen, setPoOpen] = useState(false);
  const [poSupplierId, setPoSupplierId] = useState("");
  const [poWarehouseId, setPoWarehouseId] = useState("");
  const [poNotes, setPoNotes] = useState("Generated from procurement reorder recommendations");

  const suggestions = reorderData?.data ?? [];
  const supplierPerf = perfData?.data ?? [];
  const valuation = valuationData?.data;
  const activities = activitiesData?.data ?? [];
  const suppliers = suppliersData?.data ?? [];
  const warehouses = warehousesData?.data ?? [];

  const toggleProduct = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const openGenerateModal = (preselectIds?: string[], suggestedSupplierId?: string | null) => {
    if (preselectIds) setSelectedIds(preselectIds);
    setPoSupplierId(suggestedSupplierId || suppliers[0]?.id || "");
    setPoWarehouseId(warehouses[0]?.id || "");
    setPoOpen(true);
  };

  const handleGeneratePO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) {
      toast.error("Select at least one product to reorder");
      return;
    }
    try {
      const res = await generatePO({
        supplierId: poSupplierId,
        warehouseId: poWarehouseId,
        productIds: selectedIds,
        ...(poNotes.trim() ? { notes: poNotes.trim() } : {}),
      }).unwrap();
      toast.success(`Draft PO ${res.data.orderNumber} generated`);
      setSelectedIds([]);
      setPoOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to generate draft PO"));
    }
  };

  const reorderColumns: ColumnDef<ReorderSuggestion>[] = [
    {
      id: "select",
      header: "",
      cell: ({ row }) => (
        <input
          type="checkbox"
          checked={selectedIds.includes(row.original.productId)}
          onChange={() => toggleProduct(row.original.productId)}
          className="h-4 w-4 rounded border"
          aria-label={`Select ${row.original.name}`}
        />
      ),
    },
    {
      accessorKey: "name",
      header: "Product",
      cell: ({ row }) => (
        <div>
          <p className="font-medium">{row.original.name}</p>
          <p className="font-mono text-[11px] text-muted-foreground">{row.original.sku}</p>
        </div>
      ),
    },
    {
      id: "stock",
      header: "Stock / Min",
      cell: ({ row }) => (
        <span className="text-xs font-medium text-warning">
          {row.original.currentStock} / {row.original.minStockLevel} {row.original.unit}
        </span>
      ),
    },
    {
      accessorKey: "suggestedQuantity",
      header: "Suggested Qty",
      cell: ({ row }) => (
        <Badge variant="secondary" className="text-xs">
          +{row.original.suggestedQuantity} {row.original.unit}
        </Badge>
      ),
    },
    {
      accessorKey: "estimatedCost",
      header: "Est. Cost",
      cell: ({ row }) => (
        <span className="text-xs font-semibold">
          {formatCurrency(row.original.estimatedCost, currency)}
        </span>
      ),
    },
    {
      id: "supplier",
      header: "Preferred Supplier",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {row.original.preferredSupplier?.name ?? "None yet"}
        </span>
      ),
    },
    {
      id: "action",
      header: "",
      cell: ({ row }) =>
        canCreatePO ? (
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            onClick={() =>
              openGenerateModal([row.original.productId], row.original.preferredSupplier?.id)
            }
          >
            Draft PO
          </Button>
        ) : null,
    },
  ];

  const perfColumns: ColumnDef<SupplierPerformanceItem>[] = [
    {
      accessorKey: "name",
      header: "Supplier",
      cell: ({ row }) => (
        <div>
          <p className="font-medium">{row.original.name}</p>
          <p className="text-[11px] text-muted-foreground">
            {row.original.company || row.original.country}
          </p>
        </div>
      ),
    },
    {
      accessorKey: "totalOrders",
      header: "Orders",
      cell: ({ row }) => (
        <span className="text-xs">
          {row.original.receivedOrders} / {row.original.totalOrders} received
        </span>
      ),
    },
    {
      accessorKey: "completionRate",
      header: "Completion",
      cell: ({ row }) => (
        <Badge
          variant={row.original.completionRate >= 80 ? "default" : "secondary"}
          className="text-xs"
        >
          {row.original.completionRate}%
        </Badge>
      ),
    },
    {
      accessorKey: "totalSpend",
      header: "Total Spend",
      cell: ({ row }) => (
        <span className="font-semibold">
          {formatCurrency(row.original.totalSpend, currency)}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: tCommon("status"),
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
  ];

  const warehouseChartData = (valuation?.byWarehouse ?? []).map((w) => ({
    warehouse: w.warehouseName,
    costValue: Number(w.costValue),
    retailValue: Number(w.retailValue),
  }));

  const supplierChartData = supplierPerf.slice(0, 6).map((s) => ({
    name: s.name,
    spend: Number(s.totalSpend),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("analyticsTitle")}
        subtitle={t("analyticsSubtitle")}
        icon={<BarChart3 className="h-5 w-5" />}
        actions={
          canCreatePO &&
          selectedIds.length > 0 && (
            <Button size="sm" onClick={() => openGenerateModal()} className="gap-1.5">
              <ShoppingBag className="h-4 w-4" />
              Generate Draft PO ({selectedIds.length})
            </Button>
          )
        }
      />

      {/* Top Valuation Summary */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Reorder Needed"
          value={`${suggestions.length} SKUs`}
          icon={<PackagePlus />}
          tone="warning"
          isLoading={loadingReorder}
        />
        <StatCard
          label="Total Cost Valuation"
          value={formatCurrency(valuation?.totalCostValue, currency)}
          icon={<BarChart3 />}
          tone="info"
          isLoading={loadingVal}
        />
        <StatCard
          label="Potential Retail Value"
          value={formatCurrency(valuation?.totalRetailValue, currency)}
          icon={<TrendingUp />}
          tone="success"
          isLoading={loadingVal}
        />
        <StatCard
          label="Potential Gross Margin"
          value={formatCurrency(valuation?.potentialMargin, currency)}
          icon={<Award />}
          tone="primary"
          isLoading={loadingVal}
        />
      </div>

      {/* Charts */}
      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard
          title={
            <span className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              Warehouse Valuation (Cost vs Retail)
            </span>
          }
          bodyClassName="h-72 p-4 pt-2"
        >
          {loadingVal ? (
            <Skeleton className="h-full w-full" />
          ) : warehouseChartData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
              No warehouse stock valuation data yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={warehouseChartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                <XAxis dataKey="warehouse" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis fontSize={12} tickLine={false} axisLine={false} width={48} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 8,
                    border: "1px solid var(--border)",
                    fontSize: 12,
                    background: "var(--card)",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="costValue" name="Cost Value" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="retailValue" name="Retail Value" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </SectionCard>

        <SectionCard
          title={
            <span className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-success" />
              Top Supplier Spend ({currency})
            </span>
          }
          bodyClassName="h-72 p-4 pt-2"
        >
          {loadingPerf ? (
            <Skeleton className="h-full w-full" />
          ) : supplierChartData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
              No supplier spend data yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={supplierChartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis fontSize={12} tickLine={false} axisLine={false} width={48} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 8,
                    border: "1px solid var(--border)",
                    fontSize: 12,
                    background: "var(--card)",
                  }}
                />
                <Bar dataKey="spend" name="Total Spend" fill="var(--chart-3)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </SectionCard>
      </div>

      {/* Procurement Reorder Recommendations */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <PackagePlus className="h-4 w-4 text-warning" />
            Procurement Reorder Recommendations
          </h2>
          {canCreatePO && suggestions.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              disabled={selectedIds.length === 0}
              onClick={() => openGenerateModal()}
              className="h-8 text-xs"
            >
              Generate Draft PO for Selected ({selectedIds.length})
            </Button>
          )}
        </div>
        <DataTable
          columns={reorderColumns}
          data={suggestions}
          isLoading={loadingReorder}
          emptyTitle="No reorder needed"
          emptyDescription="All active products are currently stocked above their minimum threshold."
        />
      </div>

      {/* Supplier Performance Scorecard */}
      <div className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Award className="h-4 w-4 text-primary" />
          Supplier Performance Scorecard
        </h2>
        <DataTable
          columns={perfColumns}
          data={supplierPerf}
          isLoading={loadingPerf}
          emptyTitle="No supplier metrics"
          emptyDescription="Create suppliers and purchase orders to see completion rates and spend."
        />
      </div>

      {/* Recent Audit Activities */}
      <SectionCard
        title={
          <span className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-muted-foreground" />
            Organization Audit Trail
          </span>
        }
      >
        <div className="space-y-2 text-xs">
          {loadingAct ? (
            <Skeleton className="h-28 w-full" />
          ) : activities.length === 0 ? (
            <p className="text-muted-foreground">No recent activity recorded.</p>
          ) : (
            activities.map((act) => (
              <div
                key={act.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background p-2.5"
              >
                <div>
                  <p className="font-medium">{act.action.replace(/_/g, " ")}</p>
                  <p className="text-muted-foreground">
                    {act.entityType} · {act.user?.name ?? "System"}
                  </p>
                </div>
                <span className="text-muted-foreground">
                  {new Date(act.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      </SectionCard>

      {/* Generate Draft PO Modal */}
      <Dialog open={poOpen} onOpenChange={setPoOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Generate Draft Purchase Order</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleGeneratePO} className="space-y-4">
            <p className="text-xs text-muted-foreground">
              Creating a draft PO for {selectedIds.length} selected low-stock product(s) using
              recommended reorder quantities.
            </p>
            <div className="space-y-1.5">
              <Label>Supplier *</Label>
              <Select value={poSupplierId} onValueChange={setPoSupplierId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select supplier" />
                </SelectTrigger>
                <SelectContent>
                  {suppliers.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} ({s.country})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Receiving Warehouse *</Label>
              <Select value={poWarehouseId} onValueChange={setPoWarehouseId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select warehouse" />
                </SelectTrigger>
                <SelectContent>
                  {warehouses.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name} ({w.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{tCommon("notes")}</Label>
              <Input value={poNotes} onChange={(e) => setPoNotes(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPoOpen(false)}>
                {tCommon("cancel")}
              </Button>
              <Button
                type="submit"
                disabled={generating || !poSupplierId || !poWarehouseId}
              >
                {generating ? tCommon("saving") : "Create Draft PO"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
