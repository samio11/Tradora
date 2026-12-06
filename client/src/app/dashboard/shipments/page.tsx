"use client";

import { useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { CheckCircle2, Eye, MapPin, Pencil, Plus, Search, Truck } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/DataTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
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
import { Textarea } from "@/components/ui/textarea";
import { useUser } from "@/context/UserContext";
import { formatCurrency, hasPermission } from "@/lib/constants";
import {
  getErrorMessage,
  useCreateShipmentMutation,
  useGetSalesOrdersQuery,
  useGetShipmentByIdQuery,
  useGetShipmentsQuery,
  useGetWarehousesQuery,
  useUpdateShipmentMutation,
} from "@/store/api/tradoraApi";
import { Shipment } from "@/types";

const SHIPMENT_STATUSES = [
  "PENDING",
  "PREPARING",
  "IN_TRANSIT",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "FAILED",
  "RETURNED",
] as const;

export default function ShipmentsPage() {
  const t = useTranslations("modules");
  const tCommon = useTranslations("common");
  const { activeOrganization, memberRole } = useUser();
  const currency = activeOrganization?.currency ?? "BDT";

  const canCreate = hasPermission(memberRole, "shipment:create");
  const canUpdate = hasPermission(memberRole, "shipment:update");
  const canUpdateAssigned = hasPermission(memberRole, "shipment:update_assigned");
  const canEdit = canUpdate || canUpdateAssigned;
  const isStaff = memberRole === "STAFF";

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const { data, isLoading, isError, refetch } = useGetShipmentsQuery(
    {
      page,
      limit: 10,
      ...(search ? { search } : {}),
      ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
    },
    { skip: !activeOrganization }
  );

  const { data: salesOrdersData } = useGetSalesOrdersQuery({ limit: 100 }, { skip: !activeOrganization });
  const { data: warehousesData } = useGetWarehousesQuery({ limit: 100 }, { skip: !activeOrganization });

  const [createShipment, { isLoading: creating }] = useCreateShipmentMutation();
  const [updateShipment, { isLoading: updating }] = useUpdateShipmentMutation();

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    salesOrderId: "",
    warehouseId: "",
    carrier: "",
    trackingNumber: "",
    shippingCost: "0",
    estimatedDeliveryDate: "",
    notes: "",
  });

  const [editShipment, setEditShipment] = useState<Shipment | null>(null);
  const [updateForm, setUpdateForm] = useState({
    status: "IN_TRANSIT",
    carrier: "",
    trackingNumber: "",
    location: "",
    note: "",
    estimatedDeliveryDate: "",
  });

  const [viewId, setViewId] = useState<string | null>(null);
  const { data: detailData, isLoading: loadingDetail } = useGetShipmentByIdQuery(viewId ?? "", {
    skip: !viewId,
  });

  const salesOrders = (salesOrdersData?.data ?? []).filter((so) => so.status !== "CANCELLED");
  const warehouses = warehousesData?.data ?? [];

  const openCreateModal = () => {
    setCreateForm({
      salesOrderId: salesOrders[0]?.id ?? "",
      warehouseId: salesOrders[0]?.warehouseId ?? warehouses[0]?.id ?? "",
      carrier: activeOrganization?.country === "United States" ? "UPS Ground" : "Steadfast / Sundarban",
      trackingNumber: "",
      shippingCost: "0",
      estimatedDeliveryDate: "",
      notes: "",
    });
    setCreateOpen(true);
  };

  const openEditModal = (s: Shipment) => {
    setEditShipment(s);
    setUpdateForm({
      status: s.status,
      carrier: s.carrier,
      trackingNumber: s.trackingNumber ?? "",
      location: "",
      note: "",
      estimatedDeliveryDate: s.estimatedDeliveryDate
        ? s.estimatedDeliveryDate.slice(0, 10)
        : "",
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createShipment({
        salesOrderId: createForm.salesOrderId,
        warehouseId: createForm.warehouseId,
        carrier: createForm.carrier.trim(),
        ...(createForm.trackingNumber.trim()
          ? { trackingNumber: createForm.trackingNumber.trim() }
          : {}),
        shippingCost: Number(createForm.shippingCost || 0),
        ...(createForm.estimatedDeliveryDate
          ? { estimatedDeliveryDate: new Date(createForm.estimatedDeliveryDate).toISOString() }
          : {}),
        ...(createForm.notes.trim() ? { notes: createForm.notes.trim() } : {}),
      }).unwrap();
      toast.success("Shipment created");
      setCreateOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to create shipment"));
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editShipment) return;
    try {
      await updateShipment({
        id: editShipment.id,
        body: {
          ...(isStaff
            ? updateForm.status !== editShipment.status &&
              (updateForm.status === "PENDING" || updateForm.status === "PREPARING")
              ? { status: updateForm.status }
              : {}
            : {
                status: updateForm.status,
                carrier: updateForm.carrier.trim(),
                trackingNumber: updateForm.trackingNumber.trim() || null,
              }),
          ...(updateForm.location.trim() ? { location: updateForm.location.trim() } : {}),
          ...(updateForm.note.trim() ? { note: updateForm.note.trim() } : {}),
          ...(updateForm.estimatedDeliveryDate
            ? { estimatedDeliveryDate: new Date(updateForm.estimatedDeliveryDate).toISOString() }
            : {}),
        },
      }).unwrap();
      toast.success("Shipment tracking updated");
      setEditShipment(null);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update shipment"));
    }
  };

  const allColumns: ColumnDef<Shipment>[] = [
    {
      accessorKey: "shipmentNumber",
      header: "Shipment #",
      cell: ({ row }) => (
        <div>
          <p className="font-mono text-xs font-semibold">{row.original.shipmentNumber}</p>
          <p className="text-[11px] text-muted-foreground">
            SO: {row.original.salesOrder.orderNumber}
          </p>
        </div>
      ),
    },
    {
      id: "customer",
      header: "Customer / Destination",
      cell: ({ row }) => (
        <div className="text-xs">
          <p className="font-medium">{row.original.salesOrder.customer?.name ?? "—"}</p>
          <p className="text-muted-foreground">
            {[row.original.salesOrder.customer?.city, row.original.salesOrder.customer?.country]
              .filter(Boolean)
              .join(", ")}
          </p>
        </div>
      ),
    },
    {
      accessorKey: "carrier",
      header: "Carrier & Tracking",
      cell: ({ row }) => (
        <div className="text-xs">
          <p className="font-medium">{row.original.carrier}</p>
          <p className="font-mono text-[11px] text-muted-foreground">
            {row.original.trackingNumber || "No tracking #"}
          </p>
        </div>
      ),
    },
    {
      accessorKey: "shippingCost",
      header: "Cost",
      cell: ({ row }) => (
        <span className="text-xs font-medium">
          {formatCurrency(row.original.shippingCost, currency)}
        </span>
      ),
    },
    {
      accessorKey: "estimatedDeliveryDate",
      header: "ETA",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {row.original.actualDeliveryDate
            ? `Delivered ${new Date(row.original.actualDeliveryDate).toLocaleDateString()}`
            : row.original.estimatedDeliveryDate
            ? new Date(row.original.estimatedDeliveryDate).toLocaleDateString()
            : "—"}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: tCommon("status"),
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      id: "actions",
      header: tCommon("actions"),
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8"
            onClick={() => setViewId(row.original.id)}
            aria-label="View tracking timeline"
          >
            <Eye className="h-4 w-4" />
          </Button>
          {canEdit && (
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              onClick={() => openEditModal(row.original)}
              aria-label="Update shipment"
            >
              <Pencil className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];
  const columns = allColumns.filter(
    (column) =>
      !isStaff ||
      !("accessorKey" in column) ||
      column.accessorKey !== "shippingCost"
  );

  const detail = detailData?.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("shipmentsTitle")}
        subtitle={t("shipmentsSubtitle")}
        icon={<Truck className="h-5 w-5" />}
        actions={
          canCreate && (
            <Button size="sm" onClick={openCreateModal} className="gap-1.5">
              <Plus className="h-4 w-4" />
              {t("createShipment")}
            </Button>
          )
        }
      />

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
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{tCommon("all")} Statuses</SelectItem>
            {SHIPMENT_STATUSES.map((st) => (
              <SelectItem key={st} value={st}>
                {st.replace(/_/g, " ")}
              </SelectItem>
            ))}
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
      ) : (
        <DataTable
          columns={columns}
          data={data?.data ?? []}
          isLoading={isLoading}
          meta={data?.meta}
          onPageChange={setPage}
          emptyTitle="No shipments yet"
          emptyDescription="Create a shipment linked to a sales order to track carrier milestones."
          emptyAction={
            canCreate ? (
              <Button size="sm" onClick={openCreateModal}>
                <Truck className="mr-1.5 h-4 w-4" />
                {t("createShipment")}
              </Button>
            ) : undefined
          }
        />
      )}

      {/* Create Shipment Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("createShipment")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Sales Order *</Label>
                <Select
                  value={createForm.salesOrderId}
                  onValueChange={(v) => {
                    const so = salesOrders.find((o) => o.id === v);
                    setCreateForm((prev) => ({
                      ...prev,
                      salesOrderId: v,
                      warehouseId: so?.warehouseId ?? prev.warehouseId,
                    }));
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select sales order" />
                  </SelectTrigger>
                  <SelectContent>
                    {salesOrders.map((so) => (
                      <SelectItem key={so.id} value={so.id}>
                        {so.orderNumber} — {so.customer.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Origin Warehouse *</Label>
                <Select
                  value={createForm.warehouseId}
                  onValueChange={(v) => setCreateForm({ ...createForm, warehouseId: v })}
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
              <div className="space-y-1.5">
                <Label>Carrier *</Label>
                <Input
                  required
                  value={createForm.carrier}
                  onChange={(e) => setCreateForm({ ...createForm, carrier: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Tracking Number</Label>
                <Input
                  value={createForm.trackingNumber}
                  onChange={(e) => setCreateForm({ ...createForm, trackingNumber: e.target.value })}
                  placeholder="TRK-99881122"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Shipping Cost ({currency})</Label>
                <Input
                  type="number"
                  step="0.01"
                  min={0}
                  value={createForm.shippingCost}
                  onChange={(e) => setCreateForm({ ...createForm, shippingCost: e.target.value })}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Estimated Delivery Date</Label>
                <Input
                  type="date"
                  value={createForm.estimatedDeliveryDate}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, estimatedDeliveryDate: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>{tCommon("notes")}</Label>
                <Textarea
                  value={createForm.notes}
                  onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                {tCommon("cancel")}
              </Button>
              <Button
                type="submit"
                disabled={creating || !createForm.salesOrderId || !createForm.warehouseId}
              >
                {creating ? tCommon("saving") : t("createShipment")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Update Shipment / Add Tracking Milestone Modal */}
      <Dialog open={Boolean(editShipment)} onOpenChange={(o) => !o && setEditShipment(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Update Tracking — {editShipment?.shipmentNumber}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Shipment Status *</Label>
              <Select
                value={updateForm.status}
                onValueChange={(v) => setUpdateForm({ ...updateForm, status: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(isStaff
                    ? Array.from(new Set(["PENDING", "PREPARING", editShipment?.status ?? "PENDING"]))
                    : SHIPMENT_STATUSES
                  ).map((st) => (
                    <SelectItem key={st} value={st}>
                      {st.replace(/_/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Carrier</Label>
                <Input
                  value={updateForm.carrier}
                  onChange={(e) => setUpdateForm({ ...updateForm, carrier: e.target.value })}
                  readOnly={isStaff}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Tracking Number</Label>
                <Input
                  value={updateForm.trackingNumber}
                  onChange={(e) => setUpdateForm({ ...updateForm, trackingNumber: e.target.value })}
                  readOnly={isStaff}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Checkpoint Location</Label>
              <Input
                value={updateForm.location}
                onChange={(e) => setUpdateForm({ ...updateForm, location: e.target.value })}
                placeholder="Dhaka Sorting Hub / Newark NJ Facility"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Tracking Note</Label>
              <Input
                value={updateForm.note}
                onChange={(e) => setUpdateForm({ ...updateForm, note: e.target.value })}
                placeholder="Dispatched with courier"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditShipment(null)}>
                {tCommon("cancel")}
              </Button>
              <Button type="submit" disabled={updating}>
                {updating ? tCommon("saving") : tCommon("update")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Shipment Tracking Timeline Modal */}
      <Dialog open={Boolean(viewId)} onOpenChange={(o) => !o && setViewId(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Tracking Timeline — {detail?.shipmentNumber}</DialogTitle>
          </DialogHeader>
          {loadingDetail || !detail ? (
            <div className="py-6 text-center text-sm text-muted-foreground">{tCommon("loading")}</div>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3">
                <div>
                  <p className="text-muted-foreground">Sales Order</p>
                  <p className="font-semibold">{detail.salesOrder.orderNumber}</p>
                  <p>{detail.salesOrder.customer?.name}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Carrier & Status</p>
                  <p className="font-semibold">{detail.carrier}</p>
                  <div className="mt-1">
                    <StatusBadge status={detail.status} />
                  </div>
                </div>
              </div>

              <div className="relative space-y-4 pl-6 before:absolute before:bottom-2 before:left-2.5 before:top-2 before:w-0.5 before:bg-border">
                {(detail.trackingEvents ?? []).map((ev, idx) => (
                  <div key={idx} className="relative rounded-lg border bg-card p-3">
                    <span className="absolute -left-[22px] top-3.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <CheckCircle2 className="h-3 w-3" />
                    </span>
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge status={ev.status} />
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(ev.timestamp).toLocaleString()}
                      </span>
                    </div>
                    {ev.location && (
                      <p className="mt-1.5 flex items-center gap-1 font-medium">
                        <MapPin className="h-3 w-3 text-primary" />
                        {ev.location}
                      </p>
                    )}
                    {ev.note && <p className="mt-1 text-muted-foreground">{ev.note}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
