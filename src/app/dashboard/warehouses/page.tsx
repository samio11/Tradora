"use client";

import { useState } from "react";
import { Boxes, Eye, MapPin, Pencil, Plus, Search, Trash2, Warehouse as WarehouseIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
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
  useCreateWarehouseMutation,
  useDeleteWarehouseMutation,
  useGetWarehouseByIdQuery,
  useGetWarehousesQuery,
  useUpdateWarehouseMutation,
} from "@/store/api/tradoraApi";
import { Warehouse } from "@/types";

const EMPTY_FORM = {
  name: "",
  code: "",
  location: "",
  address: "",
  city: "",
  country: "Bangladesh",
  managerName: "",
  managerPhone: "",
  capacity: "",
  isActive: true,
};

export default function WarehousesPage() {
  const t = useTranslations("modules");
  const tCommon = useTranslations("common");
  const { activeOrganization, memberRole } = useUser();
  const currency = activeOrganization?.currency ?? "BDT";

  const canWrite = hasPermission(memberRole, "warehouse:write");
  const canDelete = hasPermission(memberRole, "warehouse:delete");

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("ALL");

  const { data, isLoading, isError, refetch } = useGetWarehousesQuery(
    {
      limit: 50,
      ...(search ? { search } : {}),
      ...(activeFilter !== "ALL" ? { isActive: activeFilter } : {}),
    },
    { skip: !activeOrganization }
  );

  const [createWarehouse, { isLoading: creating }] = useCreateWarehouseMutation();
  const [updateWarehouse, { isLoading: updating }] = useUpdateWarehouseMutation();
  const [deleteWarehouse, { isLoading: deleting }] = useDeleteWarehouseMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Warehouse | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [viewId, setViewId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data: detailData, isLoading: loadingDetail } = useGetWarehouseByIdQuery(viewId ?? "", {
    skip: !viewId,
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      country: activeOrganization?.country === "United States" ? "United States" : "Bangladesh",
    });
    setFormOpen(true);
  };

  const openEdit = (w: Warehouse) => {
    setEditing(w);
    setForm({
      name: w.name,
      code: w.code,
      location: w.location ?? "",
      address: w.address ?? "",
      city: w.city ?? "",
      country: w.country,
      managerName: w.managerName ?? "",
      managerPhone: w.managerPhone ?? "",
      capacity: w.capacity ? String(w.capacity) : "",
      isActive: w.isActive,
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Record<string, unknown> = {
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      country: form.country.trim(),
      isActive: form.isActive,
      ...(form.location.trim() ? { location: form.location.trim() } : {}),
      ...(form.address.trim() ? { address: form.address.trim() } : {}),
      ...(form.city.trim() ? { city: form.city.trim() } : {}),
      ...(form.managerName.trim() ? { managerName: form.managerName.trim() } : {}),
      ...(form.managerPhone.trim() ? { managerPhone: form.managerPhone.trim() } : {}),
      capacity: form.capacity ? Number(form.capacity) : null,
    };

    try {
      if (editing) {
        await updateWarehouse({ id: editing.id, body: payload }).unwrap();
        toast.success("Warehouse updated");
      } else {
        await createWarehouse(payload).unwrap();
        toast.success("Warehouse created");
      }
      setFormOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to save warehouse"));
    }
  };

  const warehouses = data?.data ?? [];
  const detail = detailData?.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("warehousesTitle")}
        subtitle={t("warehousesSubtitle")}
        icon={<WarehouseIcon className="h-5 w-5" />}
        actions={
          canWrite && (
            <Button size="sm" onClick={openCreate} className="gap-1.5">
              <Plus className="h-4 w-4" />
              {t("addWarehouse")}
            </Button>
          )
        }
      />

      <div className="flex flex-col gap-3 rounded-xl border border-border/70 bg-card p-3 shadow-xs sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tCommon("search")}
            className="pl-9"
          />
        </div>
        <Select value={activeFilter} onValueChange={setActiveFilter}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{tCommon("all")} Warehouses</SelectItem>
            <SelectItem value="true">Active Only</SelectItem>
            <SelectItem value="false">Inactive Only</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isError ? (
        <div className="rounded-xl border bg-card p-6 text-center">
          <p className="text-sm text-destructive">{tCommon("errorOccurred")}</p>
          <Button size="sm" variant="outline" className="mt-3" onClick={() => void refetch()}>
            {tCommon("retry")}
          </Button>
        </div>
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-52 rounded-xl" />
          ))}
        </div>
      ) : warehouses.length === 0 ? (
        <EmptyState
          title="No warehouses found"
          description="Create storage locations in Bangladesh or the US to track multi-warehouse inventory."
          icon={<WarehouseIcon className="h-6 w-6" />}
          action={
            canWrite ? (
              <Button size="sm" onClick={openCreate}>
                <Plus className="mr-1.5 h-4 w-4" />
                {t("addWarehouse")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {warehouses.map((w) => {
            const used = w.totalUnits ?? 0;
            const cap = w.capacity ?? 0;
            const utilization = cap > 0 ? Math.min(100, Math.round((used / cap) * 100)) : null;

            return (
              <Card key={w.id} className="hover-lift flex flex-col justify-between overflow-hidden shadow-xs">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-3">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
                        <WarehouseIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <Badge variant="outline" className="mb-1.5 font-mono text-[11px]">
                          {w.code}
                        </Badge>
                        <CardTitle className="text-base">{w.name}</CardTitle>
                      </div>
                    </div>
                    <StatusBadge status={w.isActive ? "ACTIVE" : "INACTIVE"} />
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    {[w.location, w.city, w.country].filter(Boolean).join(", ") || "—"}
                  </p>
                </CardHeader>

                <CardContent className="space-y-3 text-xs">
                  <div className="grid grid-cols-3 gap-2 rounded-lg border border-border/60 bg-muted/40 p-2.5 text-center">
                    <div>
                      <p className="text-muted-foreground">SKUs</p>
                      <p className="num mt-0.5 text-sm font-semibold">{w.skuCount ?? 0}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Total Units</p>
                      <p className="num mt-0.5 text-sm font-semibold">{w.totalUnits ?? 0}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Available</p>
                      <p className="num mt-0.5 text-sm font-semibold text-success">{w.availableUnits ?? 0}</p>
                    </div>
                  </div>

                  {utilization !== null && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-muted-foreground">
                        <span>Capacity Utilization</span>
                        <span className="num">
                          {used} / {cap} ({utilization}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all"
                          style={{ width: `${utilization}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {w.managerName && (
                    <p className="text-muted-foreground">
                      Manager: <span className="text-foreground">{w.managerName}</span>
                      {w.managerPhone ? ` (${w.managerPhone})` : ""}
                    </p>
                  )}
                </CardContent>

                <CardFooter className="flex justify-between border-t border-border/60 pt-3">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 gap-1.5 text-xs"
                    onClick={() => setViewId(w.id)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Stock ({w.skuCount ?? 0})
                  </Button>
                  <div className="flex items-center gap-1">
                    {canWrite && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() => openEdit(w)}
                        aria-label="Edit warehouse"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    )}
                    {canDelete && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-destructive"
                        onClick={() => setDeleteId(w.id)}
                        aria-label="Delete warehouse"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Warehouse Modal */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Warehouse" : t("addWarehouse")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Warehouse Name *</Label>
                <Input
                  required
                  minLength={2}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Dhaka Central Hub"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Code *</Label>
                <Input
                  required
                  minLength={2}
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  placeholder="DHK-01"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Country *</Label>
                <Select
                  value={form.country}
                  onValueChange={(v) => setForm({ ...form, country: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Bangladesh">Bangladesh</SelectItem>
                    <SelectItem value="United States">United States</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>City</Label>
                <Input
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Location / Zone</Label>
                <Input
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Tejgaon Industrial Area"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Street Address</Label>
                <Input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Manager Name</Label>
                <Input
                  value={form.managerName}
                  onChange={(e) => setForm({ ...form, managerName: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Manager Phone</Label>
                <Input
                  value={form.managerPhone}
                  onChange={(e) => setForm({ ...form, managerPhone: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Capacity (Units)</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.capacity}
                  onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                  placeholder="10000"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    className="h-4 w-4 rounded border"
                  />
                  Active Warehouse
                </label>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                {tCommon("cancel")}
              </Button>
              <Button type="submit" disabled={creating || updating}>
                {creating || updating ? tCommon("saving") : tCommon("save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Warehouse Inventory Modal */}
      <Dialog open={Boolean(viewId)} onOpenChange={(o) => !o && setViewId(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {detail ? `${detail.name} (${detail.code}) — Inventory` : "Warehouse Inventory"}
            </DialogTitle>
          </DialogHeader>
          {loadingDetail || !detail ? (
            <div className="py-6 text-center text-sm text-muted-foreground">{tCommon("loading")}</div>
          ) : detail.inventories.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              <Boxes className="mx-auto mb-2 h-6 w-6 opacity-50" />
              No stock recorded in this warehouse yet.
            </div>
          ) : (
            <div className="space-y-2">
              {detail.inventories.map((inv) => {
                const available = inv.quantity - inv.reservedQuantity;
                const isLow = inv.quantity <= inv.product.minStockLevel;
                return (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-xs"
                  >
                    <div>
                      <p className="font-medium">{inv.product.name}</p>
                      <p className="text-muted-foreground">
                        SKU: {inv.product.sku} · Cost: {formatCurrency(inv.product.costPrice, currency)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="font-semibold">
                          {inv.quantity} {inv.product.unit}
                        </p>
                        <p className="text-muted-foreground">Available: {available}</p>
                      </div>
                      {isLow && <StatusBadge status="LOW_STOCK" />}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        loading={deleting}
        onConfirm={async () => {
          if (!deleteId) return;
          try {
            await deleteWarehouse(deleteId).unwrap();
            toast.success("Warehouse deleted");
            setDeleteId(null);
          } catch (err) {
            toast.error(getErrorMessage(err, "Failed to delete warehouse"));
          }
        }}
      />
    </div>
  );
}
