"use client";

import { useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import {
  AlertTriangle,
  ArrowLeftRight,
  Boxes,
  DollarSign,
  History,
  PlusCircle,
  Search,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/DataTable";
import { PageHeader } from "@/components/shared/PageHeader";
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
import { useUser } from "@/context/UserContext";
import { formatCurrency, hasPermission } from "@/lib/constants";
import {
  getErrorMessage,
  useAdjustStockMutation,
  useGetInventoryQuery,
  useGetInventoryValuationQuery,
  useGetLowStockAlertsQuery,
  useGetProductsQuery,
  useGetStockMovementsQuery,
  useGetWarehousesQuery,
  useTransferStockMutation,
} from "@/store/api/tradoraApi";
import { InventoryItem, LowStockAlertItem, StockMovement } from "@/types";

export default function InventoryPage() {
  const t = useTranslations("modules");
  const tCommon = useTranslations("common");
  const { activeOrganization, memberRole } = useUser();
  const currency = activeOrganization?.currency ?? "BDT";

  const canAdjust = hasPermission(memberRole, "inventory:adjust");
  const canTransfer = hasPermission(memberRole, "inventory:transfer");

  const [tab, setTab] = useState<"stock" | "alerts" | "movements">("stock");
  const [page, setPage] = useState(1);
  const [movPage, setMovPage] = useState(1);
  const [search, setSearch] = useState("");
  const [warehouseFilter, setWarehouseFilter] = useState("ALL");
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const { data: valuationData } = useGetInventoryValuationQuery(undefined, {
    skip: !activeOrganization,
  });

  const { data: invData, isLoading: loadingInv } = useGetInventoryQuery(
    {
      page,
      limit: 12,
      ...(search ? { search } : {}),
      ...(warehouseFilter !== "ALL" ? { warehouseId: warehouseFilter } : {}),
      ...(lowStockOnly ? { lowStock: "true" } : {}),
    },
    { skip: !activeOrganization }
  );

  const { data: alertsData, isLoading: loadingAlerts } = useGetLowStockAlertsQuery(undefined, {
    skip: !activeOrganization,
  });

  const { data: movementsData, isLoading: loadingMovements } = useGetStockMovementsQuery(
    { page: movPage, limit: 15 },
    { skip: !activeOrganization || tab !== "movements" }
  );

  const { data: productsData } = useGetProductsQuery({ limit: 100 }, { skip: !activeOrganization });
  const { data: warehousesData } = useGetWarehousesQuery({ limit: 100 }, { skip: !activeOrganization });

  const [adjustStock, { isLoading: adjusting }] = useAdjustStockMutation();
  const [transferStock, { isLoading: transferring }] = useTransferStockMutation();

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustForm, setAdjustForm] = useState({
    productId: "",
    warehouseId: "",
    type: "STOCK_IN" as "STOCK_IN" | "STOCK_OUT" | "ADJUSTMENT",
    quantity: "10",
    reason: "",
  });

  const [transferOpen, setTransferOpen] = useState(false);
  const [transferForm, setTransferForm] = useState({
    productId: "",
    fromWarehouseId: "",
    toWarehouseId: "",
    quantity: "5",
    reason: "",
  });

  const valuation = valuationData?.data;
  const products = productsData?.data ?? [];
  const warehouses = warehousesData?.data ?? [];
  const alerts = alertsData?.data ?? [];

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adjustStock({
        productId: adjustForm.productId,
        warehouseId: adjustForm.warehouseId,
        type: adjustForm.type,
        quantity: Number(adjustForm.quantity),
        ...(adjustForm.reason.trim() ? { reason: adjustForm.reason.trim() } : {}),
      }).unwrap();
      toast.success("Inventory updated successfully");
      setAdjustOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, "Stock adjustment failed"));
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await transferStock({
        productId: transferForm.productId,
        fromWarehouseId: transferForm.fromWarehouseId,
        toWarehouseId: transferForm.toWarehouseId,
        quantity: Number(transferForm.quantity),
        ...(transferForm.reason.trim() ? { reason: transferForm.reason.trim() } : {}),
      }).unwrap();
      toast.success("Stock transferred between warehouses");
      setTransferOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, "Stock transfer failed"));
    }
  };

  const stockColumns: ColumnDef<InventoryItem>[] = [
    {
      id: "product",
      header: "Product",
      cell: ({ row }) => (
        <div>
          <p className="font-medium">{row.original.product.name}</p>
          <p className="font-mono text-[11px] text-muted-foreground">{row.original.product.sku}</p>
        </div>
      ),
    },
    {
      id: "warehouse",
      header: "Warehouse",
      cell: ({ row }) => (
        <div>
          <p className="text-xs font-medium">{row.original.warehouse.name}</p>
          <p className="text-[11px] text-muted-foreground">{row.original.warehouse.code}</p>
        </div>
      ),
    },
    {
      accessorKey: "quantity",
      header: "On Hand",
      cell: ({ row }) => (
        <span className="font-semibold">
          {row.original.quantity} {row.original.product.unit}
        </span>
      ),
    },
    {
      accessorKey: "availableQuantity",
      header: "Available",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {row.original.availableQuantity} (Res: {row.original.reservedQuantity})
        </span>
      ),
    },
    {
      accessorKey: "stockValue",
      header: "Valuation",
      cell: ({ row }) => (
        <span className="text-xs font-medium">
          {formatCurrency(row.original.stockValue, currency)}
        </span>
      ),
    },
    {
      id: "status",
      header: tCommon("status"),
      cell: ({ row }) =>
        row.original.isLowStock ? (
          <Badge variant="outline" className="border-warning/40 bg-warning/10 text-[11px] text-warning">
            Low Stock (&le; {row.original.product.minStockLevel})
          </Badge>
        ) : (
          <StatusBadge status="ACTIVE" />
        ),
    },
  ];

  const alertColumns: ColumnDef<LowStockAlertItem>[] = [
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
      accessorKey: "totalStock",
      header: "Current Stock",
      cell: ({ row }) => (
        <span className="font-semibold text-warning">
          {row.original.totalStock} {row.original.unit}
        </span>
      ),
    },
    {
      accessorKey: "minStockLevel",
      header: "Min Threshold",
      cell: ({ row }) => `${row.original.minStockLevel} ${row.original.unit}`,
    },
    {
      accessorKey: "shortfall",
      header: "Shortfall",
      cell: ({ row }) => (
        <Badge variant="destructive" className="text-xs">
          -{row.original.shortfall} {row.original.unit}
        </Badge>
      ),
    },
    {
      id: "warehouses",
      header: "By Warehouse",
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          {row.original.warehouses.map((w) => (
            <Badge key={w.warehouseId} variant="secondary" className="text-[11px]">
              {w.warehouseName}: {w.quantity}
            </Badge>
          ))}
        </div>
      ),
    },
  ];

  const movementColumns: ColumnDef<StockMovement>[] = [
    {
      accessorKey: "createdAt",
      header: tCommon("date"),
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {new Date(row.original.createdAt).toLocaleString()}
        </span>
      ),
    },
    {
      accessorKey: "type",
      header: "Type",
      cell: ({ row }) => <StatusBadge status={row.original.type} />,
    },
    {
      id: "product",
      header: "Product",
      cell: ({ row }) => (
        <div>
          <p className="text-xs font-medium">{row.original.product.name}</p>
          <p className="font-mono text-[11px] text-muted-foreground">{row.original.product.sku}</p>
        </div>
      ),
    },
    {
      id: "warehouse",
      header: "Warehouse",
      cell: ({ row }) => (
        <span className="text-xs">
          {row.original.warehouse.name}
          {row.original.targetWarehouse ? ` → ${row.original.targetWarehouse.name}` : ""}
        </span>
      ),
    },
    {
      id: "delta",
      header: "Change",
      cell: ({ row }) => (
        <span className="text-xs font-medium">
          {row.original.previousQuantity} → {row.original.newQuantity} ({row.original.quantity}{" "}
          {row.original.product.unit})
        </span>
      ),
    },
    {
      accessorKey: "reason",
      header: "Reason / Actor",
      cell: ({ row }) => (
        <div className="text-xs text-muted-foreground">
          <p>{row.original.reason || row.original.referenceType || "—"}</p>
          <p className="text-[11px]">{row.original.createdBy.name}</p>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("inventoryTitle")}
        subtitle={t("inventorySubtitle")}
        icon={<Boxes className="h-5 w-5" />}
        actions={
          <div className="flex flex-wrap gap-2">
            {canAdjust && (
              <Button size="sm" onClick={() => setAdjustOpen(true)} className="gap-1.5">
                <PlusCircle className="h-4 w-4" />
                {t("adjustStock")}
              </Button>
            )}
            {canTransfer && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setTransferOpen(true)}
                className="gap-1.5"
              >
                <ArrowLeftRight className="h-4 w-4" />
                {t("transferStock")}
              </Button>
            )}
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Units On Hand"
          value={valuation?.totalUnits ?? 0}
          icon={<Boxes />}
          tone="primary"
        />
        <StatCard
          label="Cost Valuation"
          value={formatCurrency(valuation?.totalCostValue, currency)}
          icon={<DollarSign />}
          tone="info"
        />
        <StatCard
          label="Retail Valuation"
          value={formatCurrency(valuation?.totalRetailValue, currency)}
          icon={<DollarSign />}
          tone="success"
        />
        <StatCard
          label="Low Stock Alerts"
          value={alerts.length}
          icon={<AlertTriangle />}
          tone="warning"
        />
      </div>

      {/* Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border/70 bg-card p-1 shadow-xs">
        <Button
          size="sm"
          variant={tab === "stock" ? "default" : "ghost"}
          onClick={() => setTab("stock")}
          className="gap-1.5 rounded-lg"
        >
          <Boxes className="h-4 w-4" />
          Current Stock
        </Button>
        <Button
          size="sm"
          variant={tab === "alerts" ? "default" : "ghost"}
          onClick={() => setTab("alerts")}
          className="gap-1.5 rounded-lg"
        >
          <AlertTriangle className="h-4 w-4" />
          Low Stock Alerts ({alerts.length})
        </Button>
        <Button
          size="sm"
          variant={tab === "movements" ? "default" : "ghost"}
          onClick={() => setTab("movements")}
          className="gap-1.5 rounded-lg"
        >
          <History className="h-4 w-4" />
          Stock Movements
        </Button>
      </div>

      {tab === "stock" && (
        <>
          <div className="flex flex-col gap-3 rounded-xl border border-border/70 bg-card p-3 shadow-xs sm:flex-row sm:items-center">
            <div className="relative w-full sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={tCommon("search")}
                className="pl-9"
              />
            </div>
            <Select
              value={warehouseFilter}
              onValueChange={(v) => {
                setWarehouseFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full sm:w-52">
                <SelectValue placeholder="All Warehouses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">{tCommon("all")} Warehouses</SelectItem>
                {warehouses.map((w) => (
                  <SelectItem key={w.id} value={w.id}>
                    {w.name} ({w.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              variant={lowStockOnly ? "default" : "outline"}
              onClick={() => {
                setLowStockOnly(!lowStockOnly);
                setPage(1);
              }}
              className="sm:ml-auto"
            >
              Low Stock Only
            </Button>
          </div>
          <DataTable
            columns={stockColumns}
            data={invData?.data ?? []}
            isLoading={loadingInv}
            meta={invData?.meta}
            onPageChange={setPage}
          />
        </>
      )}

      {tab === "alerts" && (
        <DataTable
          columns={alertColumns}
          data={alerts}
          isLoading={loadingAlerts}
          emptyTitle="All stock levels healthy"
          emptyDescription="No products are currently at or below their minimum stock threshold."
        />
      )}

      {tab === "movements" && (
        <DataTable
          columns={movementColumns}
          data={movementsData?.data ?? []}
          isLoading={loadingMovements}
          meta={movementsData?.meta}
          onPageChange={setMovPage}
        />
      )}

      {/* Adjust Stock Modal */}
      <Dialog open={adjustOpen} onOpenChange={setAdjustOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("adjustStock")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAdjust} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Product *</Label>
              <Select
                value={adjustForm.productId}
                onValueChange={(v) => setAdjustForm({ ...adjustForm, productId: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select product" />
                </SelectTrigger>
                <SelectContent>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} ({p.sku})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Warehouse *</Label>
              <Select
                value={adjustForm.warehouseId}
                onValueChange={(v) => setAdjustForm({ ...adjustForm, warehouseId: v })}
              >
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
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Movement Type *</Label>
                <Select
                  value={adjustForm.type}
                  onValueChange={(v) =>
                    setAdjustForm({
                      ...adjustForm,
                      type: v as "STOCK_IN" | "STOCK_OUT" | "ADJUSTMENT",
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="STOCK_IN">STOCK IN (+)</SelectItem>
                    <SelectItem value="STOCK_OUT">STOCK OUT (-)</SelectItem>
                    <SelectItem value="ADJUSTMENT">ADJUSTMENT (+/-)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Quantity *</Label>
                <Input
                  type="number"
                  required
                  value={adjustForm.quantity}
                  onChange={(e) => setAdjustForm({ ...adjustForm, quantity: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Reason</Label>
              <Input
                value={adjustForm.reason}
                onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                placeholder="Cycle count / initial opening balance"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAdjustOpen(false)}>
                {tCommon("cancel")}
              </Button>
              <Button
                type="submit"
                disabled={adjusting || !adjustForm.productId || !adjustForm.warehouseId}
              >
                {adjusting ? tCommon("saving") : tCommon("confirm")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Transfer Stock Modal */}
      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("transferStock")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleTransfer} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Product *</Label>
              <Select
                value={transferForm.productId}
                onValueChange={(v) => setTransferForm({ ...transferForm, productId: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select product" />
                </SelectTrigger>
                <SelectContent>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} ({p.sku})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Source Warehouse *</Label>
              <Select
                value={transferForm.fromWarehouseId}
                onValueChange={(v) => setTransferForm({ ...transferForm, fromWarehouseId: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="From warehouse" />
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
              <Label>Destination Warehouse *</Label>
              <Select
                value={transferForm.toWarehouseId}
                onValueChange={(v) => setTransferForm({ ...transferForm, toWarehouseId: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="To warehouse" />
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
              <Label>Quantity *</Label>
              <Input
                type="number"
                min={1}
                required
                value={transferForm.quantity}
                onChange={(e) => setTransferForm({ ...transferForm, quantity: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Reason</Label>
              <Input
                value={transferForm.reason}
                onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })}
                placeholder="Rebalancing stock across hubs"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTransferOpen(false)}>
                {tCommon("cancel")}
              </Button>
              <Button
                type="submit"
                disabled={
                  transferring ||
                  !transferForm.productId ||
                  !transferForm.fromWarehouseId ||
                  !transferForm.toWarehouseId
                }
              >
                {transferring ? tCommon("saving") : tCommon("confirm")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
