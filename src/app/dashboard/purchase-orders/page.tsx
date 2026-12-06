"use client";

import { useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import {
  Building2,
  Eye,
  PackageCheck,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable } from "@/components/shared/DataTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { RemoteImage } from "@/components/shared/RemoteImage";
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
import { formatCurrency, hasPermission, PAYMENT_METHODS } from "@/lib/constants";
import {
  getErrorMessage,
  useCreatePurchaseOrderMutation,
  useDeletePurchaseOrderMutation,
  useGetProductsQuery,
  useGetPurchaseOrderByIdQuery,
  useGetPurchaseOrdersQuery,
  useGetSuppliersQuery,
  useGetWarehousesQuery,
  useReceivePurchaseOrderMutation,
  useUpdatePurchaseOrderMutation,
} from "@/store/api/tradoraApi";
import { PurchaseOrder } from "@/types";

interface LineItemDraft {
  productId: string;
  quantity: string;
  unitPrice: string;
}

export default function PurchaseOrdersPage() {
  const t = useTranslations("modules");
  const tCommon = useTranslations("common");
  const { activeOrganization, memberRole } = useUser();
  const currency = activeOrganization?.currency ?? "BDT";
  const market = activeOrganization?.country === "United States" ? "US" : "BD";

  const canWrite = hasPermission(memberRole, "order:write");
  const canApprove = hasPermission(memberRole, "order:approve");
  const canDelete = hasPermission(memberRole, "order:delete");

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const { data, isLoading, isError, refetch } = useGetPurchaseOrdersQuery(
    {
      page,
      limit: 10,
      ...(search ? { search } : {}),
      ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
    },
    { skip: !activeOrganization }
  );

  const { data: suppliersData } = useGetSuppliersQuery({ limit: 100 }, { skip: !activeOrganization });
  const { data: warehousesData } = useGetWarehousesQuery({ limit: 100 }, { skip: !activeOrganization });
  const { data: productsData } = useGetProductsQuery({ limit: 100 }, { skip: !activeOrganization });

  const [createPO, { isLoading: creating }] = useCreatePurchaseOrderMutation();
  const [updatePO, { isLoading: updating }] = useUpdatePurchaseOrderMutation();
  const [receivePO, { isLoading: receiving }] = useReceivePurchaseOrderMutation();
  const [deletePO, { isLoading: deleting }] = useDeletePurchaseOrderMutation();

  const [createOpen, setCreateOpen] = useState(false);
  const [supplierId, setSupplierId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [initialStatus, setInitialStatus] = useState<"DRAFT" | "PENDING" | "APPROVED" | "ORDERED">("PENDING");
  const [taxRate, setTaxRate] = useState(activeOrganization?.defaultTaxRate ?? "0");
  const [shippingCost, setShippingCost] = useState("0");
  const [expectedDate, setExpectedDate] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<LineItemDraft[]>([{ productId: "", quantity: "10", unitPrice: "0" }]);

  const [viewId, setViewId] = useState<string | null>(null);
  const [receiveId, setReceiveId] = useState<string | null>(null);
  const [receiveQtyMap, setReceiveQtyMap] = useState<Record<string, string>>({});
  const [recordExpense, setRecordExpense] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState("BANK_TRANSFER");
  const [receiveNotes, setReceiveNotes] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data: detailData, isLoading: loadingDetail } = useGetPurchaseOrderByIdQuery(
    viewId ?? receiveId ?? "",
    { skip: !viewId && !receiveId }
  );

  const suppliers = suppliersData?.data ?? [];
  const warehouses = warehousesData?.data ?? [];
  const products = productsData?.data ?? [];

  const openCreateModal = () => {
    setSupplierId(suppliers[0]?.id ?? "");
    setWarehouseId(warehouses[0]?.id ?? "");
    setInitialStatus("PENDING");
    setTaxRate(activeOrganization?.defaultTaxRate ?? "0");
    setShippingCost("0");
    setExpectedDate("");
    setNotes("");
    setItems([{ productId: products[0]?.id ?? "", quantity: "10", unitPrice: products[0]?.costPrice ?? "0" }]);
    setCreateOpen(true);
  };

  const subtotalPreview = items.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0),
    0
  );
  const taxPreview = (subtotalPreview * Number(taxRate || 0)) / 100;
  const grandTotalPreview = subtotalPreview + taxPreview + Number(shippingCost || 0);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = items
      .filter((i) => i.productId && Number(i.quantity) > 0)
      .map((i) => ({
        productId: i.productId,
        quantity: Number(i.quantity),
        unitPrice: Number(i.unitPrice || 0),
      }));

    if (validItems.length === 0) {
      toast.error("Add at least one valid product line item");
      return;
    }

    try {
      await createPO({
        supplierId,
        warehouseId,
        status: initialStatus,
        taxRate: Number(taxRate || 0),
        shippingCost: Number(shippingCost || 0),
        ...(expectedDate ? { expectedDate: new Date(expectedDate).toISOString() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        items: validItems,
      }).unwrap();
      toast.success("Purchase order created");
      setCreateOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to create purchase order"));
    }
  };

  const openReceiveModal = (id: string) => {
    setReceiveQtyMap({});
    setRecordExpense(true);
    setPaymentMethod(market === "BD" ? "BKASH" : "BANK_TRANSFER");
    setReceiveNotes("");
    setReceiveId(id);
  };

  const handleReceive = async (e: React.FormEvent) => {
    e.preventDefault();
    const po = detailData?.data;
    if (!po || !receiveId) return;

    const payloadItems = (po.items ?? [])
      .map((item) => {
        const remaining = item.quantity - item.receivedQuantity;
        const entered = Number(receiveQtyMap[item.id] ?? remaining);
        return { itemId: item.id, quantityReceived: entered, remaining };
      })
      .filter((i) => i.remaining > 0 && i.quantityReceived > 0)
      .map(({ itemId, quantityReceived }) => ({ itemId, quantityReceived }));

    if (payloadItems.length === 0) {
      toast.error("Enter at least one positive quantity to receive");
      return;
    }

    try {
      await receivePO({
        id: receiveId,
        body: {
          items: payloadItems,
          recordExpense,
          paymentMethod,
          ...(receiveNotes.trim() ? { notes: receiveNotes.trim() } : {}),
        },
      }).unwrap();
      toast.success("Stock received and inventory updated");
      setReceiveId(null);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to receive items"));
    }
  };

  const columns: ColumnDef<PurchaseOrder>[] = [
    {
      accessorKey: "orderNumber",
      header: "Order #",
      cell: ({ row }) => (
        <div>
          <p className="font-mono text-xs font-semibold">{row.original.orderNumber}</p>
          <p className="text-[11px] text-muted-foreground">
            {new Date(row.original.orderDate).toLocaleDateString()}
          </p>
        </div>
      ),
    },
    {
      id: "supplier",
      header: "Supplier",
      cell: ({ row }) => (
        <div>
          <p className="text-xs font-medium">{row.original.supplier.name}</p>
          <p className="text-[11px] text-muted-foreground">{row.original.warehouse.name}</p>
        </div>
      ),
    },
    {
      id: "itemsCount",
      header: "Items",
      cell: ({ row }) => <span className="text-xs">{row.original._count?.items ?? 0}</span>,
    },
    {
      accessorKey: "grandTotal",
      header: "Total",
      cell: ({ row }) => (
        <span className="font-semibold">
          {formatCurrency(row.original.grandTotal, row.original.currency)}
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
      cell: ({ row }) => {
        const po = row.original;
        const canReceive =
          canWrite &&
          ["APPROVED", "ORDERED", "PARTIALLY_RECEIVED", "PENDING"].includes(po.status);
        return (
          <div className="flex items-center gap-1">
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              onClick={() => setViewId(po.id)}
              aria-label="View PO"
            >
              <Eye className="h-4 w-4" />
            </Button>
            {canReceive && (
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-success"
                onClick={() => openReceiveModal(po.id)}
                title={t("receiveItems")}
              >
                <PackageCheck className="h-4 w-4" />
              </Button>
            )}
            {canDelete && (
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-destructive"
                onClick={() => setDeleteId(po.id)}
                aria-label="Delete PO"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const detail = detailData?.data;

  return (
    <div className="space-y-6">
      <div className="no-print space-y-6">
        <PageHeader
          title={t("purchaseOrdersTitle")}
          subtitle={t("purchaseOrdersSubtitle")}
          icon={<ShoppingBag className="h-5 w-5" />}
          actions={
            canWrite && (
              <Button size="sm" onClick={openCreateModal} className="gap-1.5">
                <Plus className="h-4 w-4" />
                {t("createPO")}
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
              <SelectItem value="DRAFT">DRAFT</SelectItem>
              <SelectItem value="PENDING">PENDING</SelectItem>
              <SelectItem value="APPROVED">APPROVED</SelectItem>
              <SelectItem value="ORDERED">ORDERED</SelectItem>
              <SelectItem value="PARTIALLY_RECEIVED">PARTIALLY RECEIVED</SelectItem>
              <SelectItem value="RECEIVED">RECEIVED</SelectItem>
              <SelectItem value="CANCELLED">CANCELLED</SelectItem>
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
            emptyTitle="No purchase orders yet"
            emptyDescription="Create a purchase order to procure inventory from your suppliers."
            emptyAction={
              canWrite ? (
                <Button size="sm" onClick={openCreateModal}>
                  <ShoppingBag className="mr-1.5 h-4 w-4" />
                  {t("createPO")}
                </Button>
              ) : undefined
            }
          />
        )}
      </div>

      {/* Create Purchase Order Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("createPO")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Supplier *</Label>
                <Select value={supplierId} onValueChange={setSupplierId}>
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
                <Select value={warehouseId} onValueChange={setWarehouseId}>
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
                <Label>Initial Status</Label>
                <Select
                  value={initialStatus}
                  onValueChange={(v) =>
                    setInitialStatus(v as "DRAFT" | "PENDING" | "APPROVED" | "ORDERED")
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DRAFT">DRAFT</SelectItem>
                    <SelectItem value="PENDING">PENDING</SelectItem>
                    {canApprove && <SelectItem value="APPROVED">APPROVED</SelectItem>}
                    {canApprove && <SelectItem value="ORDERED">ORDERED</SelectItem>}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Expected Delivery Date</Label>
                <Input
                  type="date"
                  value={expectedDate}
                  onChange={(e) => setExpectedDate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Line Items *</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={() =>
                    setItems((prev) => [
                      ...prev,
                      {
                        productId: products[0]?.id ?? "",
                        quantity: "1",
                        unitPrice: products[0]?.costPrice ?? "0",
                      },
                    ])
                  }
                >
                  + Add Line
                </Button>
              </div>

              <div className="space-y-2 rounded-lg border p-3">
                {items.map((item, idx) => (
                  <div key={idx} className="grid gap-2 sm:grid-cols-12 sm:items-end">
                    <div className="sm:col-span-6">
                      <Label className="text-[11px]">Product</Label>
                      <Select
                        value={item.productId}
                        onValueChange={(pid) => {
                          const prod = products.find((p) => p.id === pid);
                          setItems((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? {
                                    ...row,
                                    productId: pid,
                                    unitPrice: prod?.costPrice ?? row.unitPrice,
                                  }
                                : row
                            )
                          );
                        }}
                      >
                        <SelectTrigger className="h-9 text-xs">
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
                    <div className="sm:col-span-2">
                      <Label className="text-[11px]">Qty</Label>
                      <Input
                        type="number"
                        min={1}
                        className="h-9 text-xs"
                        value={item.quantity}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, quantity: e.target.value } : row
                            )
                          )
                        }
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Label className="text-[11px]">Unit Cost ({currency})</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min={0}
                        className="h-9 text-xs"
                        value={item.unitPrice}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, unitPrice: e.target.value } : row
                            )
                          )
                        }
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-9 w-9 text-destructive"
                        disabled={items.length <= 1}
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Tax Rate (%)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min={0}
                  max={100}
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Shipping Cost ({currency})</Label>
                <Input
                  type="number"
                  step="0.01"
                  min={0}
                  value={shippingCost}
                  onChange={(e) => setShippingCost(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>{tCommon("notes")}</Label>
                <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
            </div>

            <div className="rounded-lg border bg-muted/40 p-3 text-xs">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotalPreview, currency)}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span>Tax ({taxRate || 0}%)</span>
                <span>{formatCurrency(taxPreview, currency)}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span>Shipping</span>
                <span>{formatCurrency(shippingCost || 0, currency)}</span>
              </div>
              <div className="mt-2 flex justify-between border-t pt-2 text-sm font-semibold">
                <span>Estimated Grand Total</span>
                <span>{formatCurrency(grandTotalPreview, currency)}</span>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                {tCommon("cancel")}
              </Button>
              <Button type="submit" disabled={creating || !supplierId || !warehouseId}>
                {creating ? tCommon("saving") : t("createPO")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Purchase Order Detail / Printable PO Modal */}
      <Dialog open={Boolean(viewId)} onOpenChange={(o) => !o && setViewId(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader className="no-print flex flex-row items-center justify-between pr-6">
            <DialogTitle>{detail?.orderNumber ?? "Purchase Order"}</DialogTitle>
            <Button
              size="sm"
              variant="outline"
              onClick={() => window.print()}
              className="gap-1.5"
            >
              <Printer className="h-4 w-4" />
              {tCommon("print")} PO
            </Button>
          </DialogHeader>

          {loadingDetail || !detail ? (
            <div className="py-8 text-center text-sm text-muted-foreground">{tCommon("loading")}</div>
          ) : (
            <div className="space-y-5 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4">
                <div className="flex items-start gap-3">
                  <RemoteImage
                    src={detail.organization?.logo || activeOrganization?.logo || "/logo.png"}
                    alt={detail.organization?.name ?? activeOrganization?.name ?? "Tradora"}
                    fallback={<Building2 className="h-4 w-4" aria-hidden="true" />}
                    className="h-11 w-11 rounded-lg border bg-white object-contain p-0.5"
                  />
                  <div>
                    <h3 className="text-lg font-bold">
                      {detail.organization?.name ?? activeOrganization?.name}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {[
                        detail.organization?.address,
                        detail.organization?.city,
                        detail.organization?.country,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {detail.organization?.email} · {detail.organization?.phone}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">
                    Purchase Order
                  </p>
                  <p className="font-mono text-base font-bold">{detail.orderNumber}</p>
                  <p className="text-xs text-muted-foreground">
                    Date: {new Date(detail.orderDate).toLocaleDateString()}
                  </p>
                  <div className="mt-1">
                    <StatusBadge status={detail.status} />
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border p-3 text-xs">
                  <p className="font-semibold uppercase text-muted-foreground">Supplier</p>
                  <p className="mt-1 text-sm font-medium">{detail.supplier.name}</p>
                  {detail.supplier.company && <p>{detail.supplier.company}</p>}
                  <p className="text-muted-foreground">
                    {detail.supplier.email} · {detail.supplier.phone}
                  </p>
                  <p className="text-muted-foreground">{detail.supplier.address}</p>
                </div>
                <div className="rounded-lg border p-3 text-xs">
                  <p className="font-semibold uppercase text-muted-foreground">Deliver To</p>
                  <p className="mt-1 text-sm font-medium">
                    {detail.warehouse.name} ({detail.warehouse.code})
                  </p>
                  {detail.expectedDate && (
                    <p className="mt-1 text-muted-foreground">
                      Expected: {new Date(detail.expectedDate).toLocaleDateString()}
                    </p>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/50 text-muted-foreground">
                    <tr>
                      <th className="p-2.5">Product</th>
                      <th className="p-2.5 text-right">Ordered</th>
                      <th className="p-2.5 text-right">Received</th>
                      <th className="p-2.5 text-right">Unit Cost</th>
                      <th className="p-2.5 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {(detail.items ?? []).map((item) => (
                      <tr key={item.id}>
                        <td className="p-2.5">
                          <p className="font-medium">{item.product.name}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {item.product.sku}
                          </p>
                        </td>
                        <td className="p-2.5 text-right">
                          {item.quantity} {item.product.unit}
                        </td>
                        <td className="p-2.5 text-right">
                          {item.receivedQuantity} {item.product.unit}
                        </td>
                        <td className="p-2.5 text-right">
                          {formatCurrency(item.unitPrice, detail.currency)}
                        </td>
                        <td className="p-2.5 text-right font-medium">
                          {formatCurrency(item.totalPrice, detail.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="ml-auto max-w-xs space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>{formatCurrency(detail.subtotal, detail.currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax ({detail.taxRate}%)</span>
                  <span>{formatCurrency(detail.taxAmount, detail.currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Shipping</span>
                  <span>{formatCurrency(detail.shippingCost, detail.currency)}</span>
                </div>
                <div className="flex justify-between border-t pt-2 text-sm font-bold">
                  <span>Grand Total</span>
                  <span>{formatCurrency(detail.grandTotal, detail.currency)}</span>
                </div>
              </div>

              {detail.notes && (
                <p className="rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
                  Notes: {detail.notes}
                </p>
              )}

              {canWrite && !["RECEIVED", "CANCELLED"].includes(detail.status) && (
                <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium">Update Status:</span>
                    {(["PENDING", "APPROVED", "ORDERED", "CANCELLED"] as const).map((st) => {
                      if (
                        (st === "APPROVED" || st === "ORDERED") &&
                        !canApprove
                      ) {
                        return null;
                      }
                      if (detail.status === st) return null;
                      return (
                        <Button
                          key={st}
                          size="sm"
                          variant={st === "CANCELLED" ? "destructive" : "outline"}
                          className="h-7 text-xs"
                          disabled={updating}
                          onClick={async () => {
                            try {
                              await updatePO({ id: detail.id, body: { status: st } }).unwrap();
                              toast.success(`PO marked as ${st}`);
                            } catch (err) {
                              toast.error(getErrorMessage(err));
                            }
                          }}
                        >
                          {st}
                        </Button>
                      );
                    })}
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      const id = detail.id;
                      setViewId(null);
                      openReceiveModal(id);
                    }}
                    className="gap-1.5"
                  >
                    <PackageCheck className="h-4 w-4" />
                    {t("receiveItems")}
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Receive PO Items Modal */}
      <Dialog open={Boolean(receiveId)} onOpenChange={(o) => !o && setReceiveId(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {t("receiveItems")} — {detail?.orderNumber}
            </DialogTitle>
          </DialogHeader>
          {loadingDetail || !detail ? (
            <div className="py-6 text-center text-sm text-muted-foreground">{tCommon("loading")}</div>
          ) : (
            <form onSubmit={handleReceive} className="space-y-4">
              <div className="space-y-2.5">
                {(detail.items ?? []).map((item) => {
                  const remaining = Math.max(0, item.quantity - item.receivedQuantity);
                  if (remaining === 0) return null;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-lg border p-3 text-xs"
                    >
                      <div>
                        <p className="font-medium">{item.product.name}</p>
                        <p className="text-muted-foreground">
                          Ordered: {item.quantity} · Already Received: {item.receivedQuantity} ·
                          Remaining: {remaining}
                        </p>
                      </div>
                      <Input
                        type="number"
                        min={0}
                        max={remaining}
                        className="h-8 w-24 text-right text-xs"
                        value={receiveQtyMap[item.id] ?? String(remaining)}
                        onChange={(e) =>
                          setReceiveQtyMap((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                      />
                    </div>
                  );
                })}
              </div>

              <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={recordExpense}
                    onChange={(e) => setRecordExpense(e.target.checked)}
                    className="h-4 w-4 rounded border"
                  />
                  Record expense transaction automatically
                </label>
                {recordExpense && (
                  <div className="space-y-1.5">
                    <Label className="text-xs">Payment Method</Label>
                    <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PAYMENT_METHODS.filter(
                          (m) => m.market === "BOTH" || m.market === market
                        ).map((m) => (
                          <SelectItem key={m.value} value={m.value}>
                            {m.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label className="text-xs">Receipt Notes</Label>
                  <Input
                    value={receiveNotes}
                    onChange={(e) => setReceiveNotes(e.target.value)}
                    placeholder="Inspected and stored in bay A"
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setReceiveId(null)}>
                  {tCommon("cancel")}
                </Button>
                <Button type="submit" disabled={receiving}>
                  {receiving ? tCommon("saving") : "Confirm Receipt"}
                </Button>
              </DialogFooter>
            </form>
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
            await deletePO(deleteId).unwrap();
            toast.success("Purchase order deleted");
            setDeleteId(null);
          } catch (err) {
            toast.error(getErrorMessage(err, "Failed to delete purchase order"));
          }
        }}
      />
    </div>
  );
}
