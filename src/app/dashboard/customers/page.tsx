"use client";

import { useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { Eye, Pencil, Plus, Search, Trash2, UserCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable } from "@/components/shared/DataTable";
import { PageHeader } from "@/components/shared/PageHeader";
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
import { formatCurrency, hasPermission } from "@/lib/constants";
import {
  getErrorMessage,
  useCreateCustomerMutation,
  useDeleteCustomerMutation,
  useGetCustomerByIdQuery,
  useGetCustomersQuery,
  useUpdateCustomerMutation,
} from "@/store/api/tradoraApi";
import { Customer } from "@/types";

const EMPTY_FORM = {
  name: "",
  company: "",
  email: "",
  phone: "",
  country: "Bangladesh",
  address: "",
  city: "",
  state: "",
  zipCode: "",
  status: "ACTIVE" as "ACTIVE" | "INACTIVE" | "ARCHIVED",
  notes: "",
};

export default function CustomersPage() {
  const t = useTranslations("modules");
  const tCommon = useTranslations("common");
  const { activeOrganization, memberRole } = useUser();
  const currency = activeOrganization?.currency ?? "BDT";

  const canWrite = hasPermission(memberRole, "customer:write");
  const canDelete = hasPermission(memberRole, "customer:delete");

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [countryFilter, setCountryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const { data, isLoading, isError, refetch } = useGetCustomersQuery(
    {
      page,
      limit: 10,
      ...(search ? { search } : {}),
      ...(countryFilter !== "ALL" ? { country: countryFilter } : {}),
      ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
    },
    { skip: !activeOrganization }
  );

  const [createCustomer, { isLoading: creating }] = useCreateCustomerMutation();
  const [updateCustomer, { isLoading: updating }] = useUpdateCustomerMutation();
  const [deleteCustomer, { isLoading: deleting }] = useDeleteCustomerMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [viewId, setViewId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data: detailData, isLoading: loadingDetail } = useGetCustomerByIdQuery(viewId ?? "", {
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

  const openEdit = (c: Customer) => {
    setEditing(c);
    setForm({
      name: c.name,
      company: c.company ?? "",
      email: c.email ?? "",
      phone: c.phone ?? "",
      country: c.country,
      address: c.address ?? "",
      city: c.city ?? "",
      state: c.state ?? "",
      zipCode: c.zipCode ?? "",
      status: c.status,
      notes: c.notes ?? "",
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Record<string, unknown> = {
      name: form.name.trim(),
      country: form.country.trim(),
      status: form.status,
      ...(form.company.trim() ? { company: form.company.trim() } : {}),
      email: form.email.trim(),
      ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
      ...(form.address.trim() ? { address: form.address.trim() } : {}),
      ...(form.city.trim() ? { city: form.city.trim() } : {}),
      ...(form.state.trim() ? { state: form.state.trim() } : {}),
      ...(form.zipCode.trim() ? { zipCode: form.zipCode.trim() } : {}),
      ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
    };

    try {
      if (editing) {
        await updateCustomer({ id: editing.id, body: payload }).unwrap();
        toast.success("Customer updated");
      } else {
        await createCustomer(payload).unwrap();
        toast.success("Customer created");
      }
      setFormOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to save customer"));
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteCustomer(deleteId).unwrap();
      toast.success("Customer archived");
      setDeleteId(null);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to archive customer"));
    }
  };

  const columns: ColumnDef<Customer>[] = [
    {
      accessorKey: "name",
      header: "Customer",
      cell: ({ row }) => (
        <div>
          <p className="font-medium">{row.original.name}</p>
          <p className="text-xs text-muted-foreground">{row.original.company || "Individual"}</p>
        </div>
      ),
    },
    {
      accessorKey: "email",
      header: "Contact",
      cell: ({ row }) => (
        <div className="text-xs">
          <p>{row.original.email || "—"}</p>
          <p className="text-muted-foreground">{row.original.phone || "—"}</p>
        </div>
      ),
    },
    {
      accessorKey: "country",
      header: tCommon("country"),
      cell: ({ row }) => (
        <div className="text-xs">
          <p className="font-medium">{row.original.country}</p>
          <p className="text-muted-foreground">{row.original.city || "—"}</p>
        </div>
      ),
    },
    {
      id: "orders",
      header: "Sales Orders",
      cell: ({ row }) => (
        <Badge variant="secondary" className="text-xs">
          {row.original._count?.salesOrders ?? 0}
        </Badge>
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
            aria-label="View customer"
          >
            <Eye className="h-4 w-4" />
          </Button>
          {canWrite && (
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              onClick={() => openEdit(row.original)}
              aria-label="Edit customer"
            >
              <Pencil className="h-4 w-4" />
            </Button>
          )}
          {canDelete && (
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-destructive"
              onClick={() => setDeleteId(row.original.id)}
              aria-label="Archive customer"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const detail = detailData?.data;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<UserCheck className="h-5 w-5" />}
        title={t("customersTitle")}
        subtitle={t("customersSubtitle")}
        actions={
          canWrite && (
            <Button size="sm" onClick={openCreate} className="gap-1.5">
              <Plus className="h-4 w-4" />
              {t("addCustomer")}
            </Button>
          )
        }
      />

      <div className="flex flex-col gap-3 rounded-xl border border-border/70 bg-card p-3 shadow-xs sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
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
          value={countryFilter}
          onValueChange={(v) => {
            setCountryFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder={tCommon("country")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{tCommon("all")} Countries</SelectItem>
            <SelectItem value="Bangladesh">Bangladesh</SelectItem>
            <SelectItem value="United States">United States</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder={tCommon("status")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{tCommon("all")} Statuses</SelectItem>
            <SelectItem value="ACTIVE">ACTIVE</SelectItem>
            <SelectItem value="INACTIVE">INACTIVE</SelectItem>
            <SelectItem value="ARCHIVED">ARCHIVED</SelectItem>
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
          emptyTitle="No customers found"
          emptyDescription="Add your retail or wholesale customers to create sales orders."
          emptyAction={
            canWrite ? (
              <Button size="sm" onClick={openCreate}>
                <UserCheck className="mr-1.5 h-4 w-4" />
                {t("addCustomer")}
              </Button>
            ) : undefined
          }
        />
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Customer" : t("addCustomer")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Customer Name *</Label>
                <Input
                  required
                  minLength={2}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Company</Label>
                <Input
                  value={form.company}
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder={form.country === "United States" ? "+12125550199" : "+8801711000000"}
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
              <div className="space-y-1.5">
                <Label>{form.country === "United States" ? "State" : "Division / District"}</Label>
                <Input
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{form.country === "United States" ? "ZIP Code" : "Postal Code"}</Label>
                <Input
                  value={form.zipCode}
                  onChange={(e) => setForm({ ...form, zipCode: e.target.value })}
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
                <Label>Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) =>
                    setForm({ ...form, status: v as "ACTIVE" | "INACTIVE" | "ARCHIVED" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                    <SelectItem value="INACTIVE">INACTIVE</SelectItem>
                    <SelectItem value="ARCHIVED">ARCHIVED</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>{tCommon("notes")}</Label>
                <Textarea
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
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

      {/* Customer Profile & Payment Summary Modal */}
      <Dialog open={Boolean(viewId)} onOpenChange={(o) => !o && setViewId(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{detail?.name ?? "Customer Profile"}</DialogTitle>
          </DialogHeader>
          {loadingDetail || !detail ? (
            <div className="py-6 text-center text-sm text-muted-foreground">{tCommon("loading")}</div>
          ) : (
            <div className="space-y-4 text-sm">
              {detail.paymentSummary && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">Total Order Value</p>
                    <p className="mt-1 font-semibold">
                      {formatCurrency(detail.paymentSummary.totalOrderValue, currency)}
                    </p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">Total Paid</p>
                    <p className="mt-1 font-semibold text-emerald-600">
                      {formatCurrency(detail.paymentSummary.totalPaid, currency)}
                    </p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">Outstanding Balance</p>
                    <p className="mt-1 font-semibold text-amber-600">
                      {formatCurrency(detail.paymentSummary.outstandingBalance, currency)}
                    </p>
                  </div>
                </div>
              )}

              <div className="rounded-lg border bg-muted/30 p-3 text-xs">
                <p>
                  <strong>Contact:</strong> {detail.email || "—"} · {detail.phone || "—"}
                </p>
                <p className="mt-1">
                  <strong>Address:</strong>{" "}
                  {[detail.address, detail.city, detail.state, detail.zipCode, detail.country]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Sales Order History
                </h4>
                {(detail.salesOrders ?? []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">No sales orders yet.</p>
                ) : (
                  <div className="space-y-2">
                    {detail.salesOrders?.map((so) => (
                      <div
                        key={so.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5 text-xs"
                      >
                        <div>
                          <p className="font-medium">{so.orderNumber}</p>
                          <p className="text-muted-foreground">
                            {new Date(so.orderDate).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">
                            {formatCurrency(so.grandTotal, so.currency)}
                          </span>
                          <StatusBadge status={so.paymentStatus} />
                          <StatusBadge status={so.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        onConfirm={handleDelete}
        loading={deleting}
      />
    </div>
  );
}
