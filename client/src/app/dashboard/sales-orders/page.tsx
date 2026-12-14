"use client";

import { useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import {
  Building2,
  CreditCard,
  Eye,
  Plus,
  Printer,
  Search,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable } from "@/components/shared/DataTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { RemoteImage } from "@/components/shared/RemoteImage";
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
import { Textarea } from "@/components/ui/textarea";
import { useUser } from "@/context/UserContext";
import { formatCurrency, hasPermission, PAYMENT_METHODS } from "@/lib/constants";
import { ProductWarehouseSuggestions } from "./ProductWarehouseSuggestions";
import {
  getErrorMessage,
  useCreateSalesOrderMutation,
  useDeleteSalesOrderMutation,
  useGetCustomersQuery,
  useGetProductsQuery,
  useGetSalesOrderByIdQuery,
  useGetSalesOrdersQuery,
  useGetWarehousesQuery,
  useUpdateSalesOrderMutation,
} from "@/store/api/tradoraApi";
import { SalesOrder } from "@/types";

interface LineItemDraft {
  productId: string;
  quantity: string;
  unitPrice: string;
}

export default function SalesOrdersPage() {
  const t = useTranslations("modules");
  const tCommon = useTranslations("common");
  const { activeOrganization, memberRole } = useUser();
  const currency = activeOrganization?.currency ?? "BDT";
  const market = activeOrganization?.country === "United States" ? "US" : "BD";

  const canWrite = hasPermission(memberRole, "order:write");
  const canDelete = hasPermission(memberRole, "order:delete");
  const canApprove = hasPermission(memberRole, "order:approve");
  const canRecordPayments = hasPermission(memberRole, "transaction:write");

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");

  const { data, isLoading, isError, refetch } = useGetSalesOrdersQuery(
    {
      page,
      limit: 10,
      ...(search ? { search } : {}),
      ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
      ...(paymentFilter !== "ALL" ? { paymentStatus: paymentFilter } : {}),
    },
    { skip: !activeOrganization }
  );

  const { data: customersData } = useGetCustomersQuery({ limit: 100 }, { skip: !activeOrganization });
  const {
    data: warehousesData,
    isLoading: warehousesLoading,
    isError: warehousesError,
    refetch: refetchWarehouses,
  } = useGetWarehousesQuery(
    { limit: 100, isActive: true },
    { skip: !activeOrganization }
  );
  const { data: productsData } = useGetProductsQuery({ limit: 100 }, { skip: !activeOrganization });

  const [createSO, { isLoading: creating }] = useCreateSalesOrderMutation();
  const [updateSO, { isLoading: updating }] = useUpdateSalesOrderMutation();
  const [deleteSO, { isLoading: deleting }] = useDeleteSalesOrderMutation();

  const [createOpen, setCreateOpen] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [taxRate, setTaxRate] = useState(activeOrganization?.defaultTaxRate ?? "0");
  const [shippingCost, setShippingCost] = useState("0");
  const [paidAmount, setPaidAmount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("BANK_TRANSFER");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<LineItemDraft[]>([
    { productId: "", quantity: "1", unitPrice: "0" },
  ]);

  const [viewId, setViewId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("BANK_TRANSFER");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data: detailData, isLoading: loadingDetail } = useGetSalesOrderByIdQuery(viewId ?? "", {
    skip: !viewId,
  });

  const customers = customersData?.data ?? [];
  const warehouses = warehousesData?.data ?? [];
  const products = productsData?.data ?? [];
  const selectedWarehouseId = warehouses.some((warehouse) => warehouse.id === warehouseId)
    ? warehouseId
    : warehouses[0]?.id ?? "";

  const openCreateModal = () => {
    setCustomerId(customers[0]?.id ?? "");
    setWarehouseId(warehouses[0]?.id ?? "");
    setDiscountAmount("0");
    setTaxRate(activeOrganization?.defaultTaxRate ?? "0");
    setShippingCost("0");
    setPaidAmount("0");
    setPaymentMethod(market === "BD" ? "BKASH" : "STRIPE");
    setNotes("");
    setItems([
      {
        productId: products[0]?.id ?? "",
        quantity: "1",
        unitPrice: products[0]?.sellingPrice ?? "0",
      },
    ]);
    setCreateOpen(true);
  };

  const subtotalPreview = items.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0),
    0
  );
  const taxable = Math.max(0, subtotalPreview - Number(discountAmount || 0));
  const taxPreview = (taxable * Number(taxRate || 0)) / 100;
  const grandTotalPreview = taxable + taxPreview + Number(shippingCost || 0);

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

    const paidNow = Number(paidAmount || 0);

    try {
      await createSO({
        customerId,
        warehouseId: selectedWarehouseId,
        status: "DRAFT",
        discountAmount: Number(discountAmount || 0),
        taxRate: Number(taxRate || 0),
        shippingCost: Number(shippingCost || 0),
        paidAmount: canRecordPayments ? paidNow : 0,
        ...(canRecordPayments && paidNow > 0 ? { paymentMethod } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        items: validItems,
      }).unwrap();
      toast.success("Sales order created");
      setCreateOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to create sales order"));
    }
  };

  const columns: ColumnDef<SalesOrder>[] = [
    {
      accessorKey: "orderNumber",
      header: "Invoice / Order #",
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
      id: "customer",
      header: "Customer",
      cell: ({ row }) => (
        <div>
          <p className="text-xs font-medium">{row.original.customer.name}</p>
          <p className="text-[11px] text-muted-foreground">{row.original.warehouse.name}</p>
        </div>
      ),
    },
    {
      accessorKey: "grandTotal",
      header: "Total / Paid",
      cell: ({ row }) => (
        <div className="text-xs">
          <p className="font-semibold">
            {formatCurrency(row.original.grandTotal, row.original.currency)}
          </p>
          <p className="text-muted-foreground">
            Paid: {formatCurrency(row.original.paidAmount, row.original.currency)}
          </p>
        </div>
      ),
    },
    {
      accessorKey: "paymentStatus",
      header: "Payment",
      cell: ({ row }) => <StatusBadge status={row.original.paymentStatus} />,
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
            onClick={() => {
              setPayAmount("");
              setPayMethod(market === "BD" ? "BKASH" : "STRIPE");
              setViewId(row.original.id);
            }}
            aria-label="View invoice"
          >
            <Eye className="h-4 w-4" />
          </Button>
          {canDelete && (
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-destructive"
              onClick={() => setDeleteId(row.original.id)}
              aria-label="Delete sales order"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const detail = detailData?.data;
  const balanceDue = detail
    ? Math.max(0, Number(detail.grandTotal) - Number(detail.paidAmount))
    : 0;
  const statusActions = detail
    ? (["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"] as const).filter(
        (status) => {
          if (status === detail.status) return false;
          if (status === "CANCELLED") return canDelete;
          if (status === "CONFIRMED" || !detail.stockDeducted) return canApprove;
          return true;
        }
      )
    : [];

  return (
    <div className="space-y-6">
      <div className="no-print space-y-6">
        <PageHeader
          title={t("salesOrdersTitle")}
          subtitle={t("salesOrdersSubtitle")}
          icon={<ShoppingCart className="h-5 w-5" />}
          actions={
            canWrite && (
              <Button size="sm" onClick={openCreateModal} className="gap-1.5">
                <Plus className="h-4 w-4" />
                {t("createSO")}
              </Button>
            )
          }
        />

        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-xs sm:flex-row sm:items-center">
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
            <SelectTrigger className="w-full sm:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{tCommon("all")} Statuses</SelectItem>
              <SelectItem value="DRAFT">DRAFT</SelectItem>
              <SelectItem value="CONFIRMED">CONFIRMED</SelectItem>
              <SelectItem value="PROCESSING">PROCESSING</SelectItem>
              <SelectItem value="SHIPPED">SHIPPED</SelectItem>
              <SelectItem value="DELIVERED">DELIVERED</SelectItem>
              <SelectItem value="CANCELLED">CANCELLED</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={paymentFilter}
            onValueChange={(v) => {
              setPaymentFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-full sm:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{tCommon("all")} Payments</SelectItem>
              <SelectItem value="UNPAID">UNPAID</SelectItem>
              <SelectItem value="PARTIAL">PARTIAL</SelectItem>
              <SelectItem value="PAID">PAID</SelectItem>
              <SelectItem value="REFUNDED">REFUNDED</SelectItem>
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
            emptyTitle="No sales orders yet"
            emptyDescription="Create customer sales orders with automatic stock deduction and invoice generation."
            emptyAction={
              canWrite ? (
                <Button size="sm" onClick={openCreateModal}>
                  <ShoppingCart className="mr-1.5 h-4 w-4" />
                  {t("createSO")}
                </Button>
              ) : undefined
            }
          />
        )}
      </div>

      {/* Create Sales Order Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("createSO")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Customer *</Label>
                <Select value={customerId} onValueChange={setCustomerId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select customer" />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name} ({c.country})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Fulfillment Warehouse *</Label>
                <Select
                  value={selectedWarehouseId}
                  onValueChange={setWarehouseId}
                  disabled={warehouses.length === 0}
                >
                  <SelectTrigger>
                    <SelectValue
                      placeholder={
                        warehousesLoading && warehouses.length === 0
                          ? "Loading warehouses..."
                          : warehousesError && warehouses.length === 0
                            ? "Unable to load warehouses"
                            : warehouses.length === 0
                              ? "No active warehouses"
                              : "Select warehouse"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {warehouses.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.name} ({w.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {warehousesError && warehouses.length === 0 && (
                  <p className="text-xs text-destructive">
                    Unable to load warehouses.{" "}
                    <Button
                      type="button"
                      variant="link"
                      className="h-auto p-0 text-xs"
                      onClick={() => void refetchWarehouses()}
                    >
                      Try again
                    </Button>
                  </p>
                )}
                {!warehousesLoading && !warehousesError && warehouses.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    No active warehouses are available.{" "}
                    {hasPermission(memberRole, "warehouse:write") ? (
                      <Link
                        href="/dashboard/warehouses"
                        className="font-medium text-primary underline-offset-4 hover:underline"
                        onClick={() => setCreateOpen(false)}
                      >
                        Create or activate one
                      </Link>
                    ) : (
                      "Ask an organization admin to create or activate one."
                    )}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>Payment Method</Label>
                <Select
                  value={paymentMethod}
                  onValueChange={setPaymentMethod}
                  disabled={!canRecordPayments}
                >
                  <SelectTrigger>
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
              <div className="sm:col-span-2 rounded-md border bg-muted/40 p-2 text-xs text-muted-foreground">
                New sales orders start as DRAFT. Confirm a saved order to deduct stock.
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Order Items *</Label>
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
                        unitPrice: products[0]?.sellingPrice ?? "0",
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
                                    unitPrice: prod?.sellingPrice ?? row.unitPrice,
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
                      <ProductWarehouseSuggestions
                        productId={item.productId}
                        quantity={Number(item.quantity || 0)}
                        warehouses={warehouses}
                        selectedWarehouseId={selectedWarehouseId}
                        onSelectWarehouse={setWarehouseId}
                      />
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
                      <Label className="text-[11px]">Unit Price ({currency})</Label>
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

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="space-y-1.5">
                <Label>Discount ({currency})</Label>
                <Input
                  type="number"
                  step="0.01"
                  min={0}
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Tax (%)</Label>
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
                <Label>Shipping ({currency})</Label>
                <Input
                  type="number"
                  step="0.01"
                  min={0}
                  value={shippingCost}
                  onChange={(e) => setShippingCost(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Paid Now ({currency})</Label>
                <Input
                  type="number"
                  step="0.01"
                  min={0}
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  disabled={!canRecordPayments}
                />
              </div>
              {!canRecordPayments && (
                <p className="sm:col-span-4 text-xs text-muted-foreground">
                  Payment entry requires transaction permission. Ask an organization admin to
                  record customer payments.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>{tCommon("notes")}</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>

            <div className="rounded-lg border bg-muted/40 p-3 text-xs">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotalPreview, currency)}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span>Discount</span>
                <span>-{formatCurrency(discountAmount || 0, currency)}</span>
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
              <Button type="submit" disabled={creating || !customerId || !selectedWarehouseId}>
                {creating ? tCommon("saving") : t("createSO")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Sales Order Invoice & Payment Tracking Modal */}
      <Dialog open={Boolean(viewId)} onOpenChange={(o) => !o && setViewId(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader className="no-print flex flex-row items-center justify-between pr-6">
            <DialogTitle>Invoice — {detail?.orderNumber}</DialogTitle>
            <Button
              size="sm"
              variant="outline"
              onClick={() => window.print()}
              className="gap-1.5"
            >
              <Printer className="h-4 w-4" />
              {tCommon("print")} Invoice
            </Button>
          </DialogHeader>

          {loadingDetail || !detail ? (
            <div className="py-8 text-center text-sm text-muted-foreground">{tCommon("loading")}</div>
          ) : (
            <div className="space-y-5 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4">
                <div className="flex items-start gap-3">
                  <RemoteImage
                    src={detail.organization?.logo || activeOrganization?.logo || "/logo.svg"}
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
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">Invoice</p>
                  <p className="font-mono text-base font-bold">{detail.orderNumber}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(detail.orderDate).toLocaleDateString()}
                  </p>
                  <div className="mt-1 flex justify-end gap-1.5">
                    <StatusBadge status={detail.status} />
                    <StatusBadge status={detail.paymentStatus} />
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border p-3 text-xs">
                  <p className="font-semibold uppercase text-muted-foreground">Bill To</p>
                  <p className="mt-1 text-sm font-medium">{detail.customer.name}</p>
                  {detail.customer.company && <p>{detail.customer.company}</p>}
                  <p className="text-muted-foreground">
                    {detail.customer.email} · {detail.customer.phone}
                  </p>
                  <p className="text-muted-foreground">{detail.customer.address}</p>
                </div>
                <div className="rounded-lg border p-3 text-xs">
                  <p className="font-semibold uppercase text-muted-foreground">Fulfillment</p>
                  <p className="mt-1 text-sm font-medium">
                    {detail.warehouse.name} ({detail.warehouse.code})
                  </p>
                  <div className="mt-1.5">
                    <Badge variant={detail.stockDeducted ? "secondary" : "outline"} className="text-[11px]">
                      {detail.stockDeducted ? "Stock Deducted" : "Stock Not Yet Deducted"}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/50 text-muted-foreground">
                    <tr>
                      <th className="p-2.5">Product</th>
                      <th className="p-2.5 text-right">Qty</th>
                      <th className="p-2.5 text-right">Unit Price</th>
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
                  <span className="text-muted-foreground">Discount</span>
                  <span>-{formatCurrency(detail.discountAmount, detail.currency)}</span>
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
                <div className="flex justify-between text-success">
                  <span>Paid Amount</span>
                  <span>{formatCurrency(detail.paidAmount, detail.currency)}</span>
                </div>
                <div className="flex justify-between font-semibold text-warning">
                  <span>Balance Due</span>
                  <span>{formatCurrency(balanceDue, detail.currency)}</span>
                </div>
              </div>

              {canWrite && (
                <div className="no-print space-y-4 border-t pt-4">
                  {balanceDue > 0 &&
                    detail.status !== "CANCELLED" &&
                    canRecordPayments && (
                      <div className="flex flex-wrap items-end gap-2 rounded-lg border bg-muted/30 p-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Record Payment ({detail.currency})</Label>
                          <Input
                            type="number"
                            step="0.01"
                            min={0.01}
                            max={balanceDue}
                            placeholder={String(balanceDue)}
                            value={payAmount}
                            onChange={(e) => setPayAmount(e.target.value)}
                            className="h-8 w-36 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Method</Label>
                          <Select value={payMethod} onValueChange={setPayMethod}>
                            <SelectTrigger className="h-8 w-44 text-xs">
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
                        <Button
                          size="sm"
                          className="h-8 gap-1.5 text-xs"
                          disabled={updating || !payAmount || Number(payAmount) <= 0}
                          onClick={async () => {
                            try {
                              await updateSO({
                                id: detail.id,
                                body: {
                                  paymentAmount: Number(payAmount),
                                  paymentMethod: payMethod,
                                },
                              }).unwrap();
                              toast.success("Payment recorded");
                              setPayAmount("");
                            } catch (err) {
                              toast.error(getErrorMessage(err));
                            }
                          }}
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          Add Payment
                        </Button>
                      </div>
                  )}
                  {balanceDue > 0 &&
                    detail.status !== "CANCELLED" &&
                    !canRecordPayments && (
                      <p className="text-xs text-muted-foreground">
                        Recording customer payments requires transaction permission. Ask an
                        organization admin to record this payment.
                      </p>
                    )}

                  {!["DELIVERED", "CANCELLED"].includes(detail.status) &&
                    statusActions.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium">Update Status:</span>
                        {statusActions.map((st) => (
                          <Button
                            key={st}
                            size="sm"
                            variant={st === "CANCELLED" ? "destructive" : "outline"}
                            className="h-7 text-xs"
                            disabled={updating}
                            onClick={async () => {
                              try {
                                await updateSO({
                                  id: detail.id,
                                  body: { status: st },
                                }).unwrap();
                                toast.success(`Sales order updated to ${st}`);
                              } catch (err) {
                                toast.error(getErrorMessage(err));
                              }
                            }}
                          >
                            {st}
                          </Button>
                        ))}
                      </div>
                  )}
                </div>
              )}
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
            await deleteSO(deleteId).unwrap();
            toast.success("Sales order deleted");
            setDeleteId(null);
          } catch (err) {
            toast.error(getErrorMessage(err, "Failed to delete sales order"));
          }
        }}
      />
    </div>
  );
}
