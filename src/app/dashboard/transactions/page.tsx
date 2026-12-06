"use client";

import { useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import {
  CreditCard,
  Plus,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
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
import { Textarea } from "@/components/ui/textarea";
import { useUser } from "@/context/UserContext";
import { formatCurrency, hasPermission, PAYMENT_METHODS } from "@/lib/constants";
import {
  getErrorMessage,
  useCreateTransactionMutation,
  useDeleteTransactionMutation,
  useGetTransactionSummaryQuery,
  useGetTransactionsQuery,
  useUpdateTransactionMutation,
} from "@/store/api/tradoraApi";
import { Transaction } from "@/types";

const TX_CATEGORIES = [
  "Sales Revenue",
  "Inventory Purchase",
  "Shipping & Logistics",
  "Warehouse Rent",
  "Utilities",
  "Salaries & Payroll",
  "Marketing",
  "Other",
];

export default function TransactionsPage() {
  const t = useTranslations("modules");
  const tCommon = useTranslations("common");
  const { activeOrganization, memberRole } = useUser();
  const currency = activeOrganization?.currency ?? "BDT";
  const market = activeOrganization?.country === "United States" ? "US" : "BD";

  const canWrite = hasPermission(memberRole, "transaction:write");

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [methodFilter, setMethodFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const dateParams = {
    ...(startDate ? { startDate: new Date(startDate).toISOString() } : {}),
    ...(endDate ? { endDate: new Date(endDate).toISOString() } : {}),
  };

  const { data, isLoading, isError, refetch } = useGetTransactionsQuery(
    {
      page,
      limit: 12,
      ...(search ? { search } : {}),
      ...(typeFilter !== "ALL" ? { type: typeFilter } : {}),
      ...(methodFilter !== "ALL" ? { paymentMethod: methodFilter } : {}),
      ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
      ...dateParams,
    },
    { skip: !activeOrganization }
  );

  const { data: summaryData } = useGetTransactionSummaryQuery(dateParams, {
    skip: !activeOrganization,
  });

  const [createTx, { isLoading: creating }] = useCreateTransactionMutation();
  const [updateTx] = useUpdateTransactionMutation();
  const [deleteTx, { isLoading: deleting }] = useDeleteTransactionMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState({
    type: "EXPENSE" as "INCOME" | "EXPENSE",
    category: "Warehouse Rent",
    amount: "",
    paymentMethod: market === "BD" ? "BKASH" : "STRIPE",
    status: "COMPLETED" as "PENDING" | "COMPLETED" | "FAILED" | "CANCELLED",
    reference: "",
    description: "",
    transactionDate: new Date().toISOString().slice(0, 10),
  });

  const summary = summaryData?.data;

  const openCreateModal = () => {
    setForm({
      type: "EXPENSE",
      category: "Warehouse Rent",
      amount: "",
      paymentMethod: market === "BD" ? "BKASH" : "STRIPE",
      status: "COMPLETED",
      reference: "",
      description: "",
      transactionDate: new Date().toISOString().slice(0, 10),
    });
    setFormOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createTx({
        type: form.type,
        category: form.category.trim(),
        amount: Number(form.amount),
        paymentMethod: form.paymentMethod,
        status: form.status,
        ...(form.reference.trim() ? { reference: form.reference.trim() } : {}),
        ...(form.description.trim() ? { description: form.description.trim() } : {}),
        ...(form.transactionDate
          ? { transactionDate: new Date(form.transactionDate).toISOString() }
          : {}),
      }).unwrap();
      toast.success("Transaction recorded");
      setFormOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to record transaction"));
    }
  };

  const columns: ColumnDef<Transaction>[] = [
    {
      accessorKey: "transactionDate",
      header: tCommon("date"),
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {new Date(row.original.transactionDate).toLocaleDateString()}
        </span>
      ),
    },
    {
      accessorKey: "type",
      header: "Type",
      cell: ({ row }) => <StatusBadge status={row.original.type} />,
    },
    {
      accessorKey: "category",
      header: "Category & Details",
      cell: ({ row }) => (
        <div>
          <p className="text-xs font-medium">{row.original.category}</p>
          <p className="text-[11px] text-muted-foreground">
            {row.original.description || row.original.reference || "—"}
          </p>
        </div>
      ),
    },
    {
      accessorKey: "paymentMethod",
      header: "Method",
      cell: ({ row }) => (
        <Badge variant="outline" className="text-[11px]">
          {row.original.paymentMethod.replace(/_/g, " ")}
        </Badge>
      ),
    },
    {
      accessorKey: "amount",
      header: "Amount",
      cell: ({ row }) => (
        <span
          className={`font-semibold ${
            row.original.type === "INCOME" ? "text-success" : "text-destructive"
          }`}
        >
          {row.original.type === "INCOME" ? "+" : "-"}
          {formatCurrency(row.original.amount, row.original.currency)}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: tCommon("status"),
      cell: ({ row }) =>
        canWrite ? (
          <Select
            value={row.original.status}
            onValueChange={async (st) => {
              try {
                await updateTx({ id: row.original.id, body: { status: st } }).unwrap();
                toast.success("Transaction status updated");
              } catch (err) {
                toast.error(getErrorMessage(err));
              }
            }}
          >
            <SelectTrigger className="h-7 w-28 text-[11px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="COMPLETED">COMPLETED</SelectItem>
              <SelectItem value="PENDING">PENDING</SelectItem>
              <SelectItem value="FAILED">FAILED</SelectItem>
              <SelectItem value="CANCELLED">CANCELLED</SelectItem>
            </SelectContent>
          </Select>
        ) : (
          <StatusBadge status={row.original.status} />
        ),
    },
    {
      id: "actions",
      header: tCommon("actions"),
      cell: ({ row }) =>
        canWrite ? (
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-destructive"
            onClick={() => setDeleteId(row.original.id)}
            aria-label="Delete transaction"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("transactionsTitle")}
        subtitle={t("transactionsSubtitle")}
        icon={<Wallet className="h-5 w-5" />}
        actions={
          canWrite && (
            <Button size="sm" onClick={openCreateModal} className="gap-1.5">
              <Plus className="h-4 w-4" />
              {t("addTransaction")}
            </Button>
          )
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Income"
          value={formatCurrency(summary?.totalIncome, currency)}
          icon={<TrendingUp />}
          tone="success"
        />
        <StatCard
          label="Total Expenses"
          value={formatCurrency(summary?.totalExpense, currency)}
          icon={<TrendingDown />}
          tone="danger"
        />
        <StatCard
          label="Net Cash Flow"
          value={formatCurrency(summary?.netCashFlow, currency)}
          icon={<Wallet />}
          tone="primary"
        />
        <StatCard
          label="Completed Entries"
          value={summary?.transactionCount ?? 0}
          icon={<CreditCard />}
          tone="info"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/70 bg-card p-3 shadow-xs">
        <div className="relative w-full min-w-[200px] sm:max-w-xs">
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
          value={typeFilter}
          onValueChange={(v) => {
            setTypeFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{tCommon("all")} Types</SelectItem>
            <SelectItem value="INCOME">INCOME</SelectItem>
            <SelectItem value="EXPENSE">EXPENSE</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={methodFilter}
          onValueChange={(v) => {
            setMethodFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{tCommon("all")} Methods</SelectItem>
            {PAYMENT_METHODS.map((m) => (
              <SelectItem key={m.value} value={m.value}>
                {m.label}
              </SelectItem>
            ))}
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
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{tCommon("all")} Statuses</SelectItem>
            <SelectItem value="COMPLETED">COMPLETED</SelectItem>
            <SelectItem value="PENDING">PENDING</SelectItem>
            <SelectItem value="FAILED">FAILED</SelectItem>
            <SelectItem value="CANCELLED">CANCELLED</SelectItem>
          </SelectContent>
        </Select>
        <Input
          type="date"
          value={startDate}
          onChange={(e) => {
            setStartDate(e.target.value);
            setPage(1);
          }}
          className="w-full text-xs sm:w-36"
          aria-label="Start date"
        />
        <Input
          type="date"
          value={endDate}
          onChange={(e) => {
            setEndDate(e.target.value);
            setPage(1);
          }}
          className="w-full text-xs sm:w-36"
          aria-label="End date"
        />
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
          emptyTitle="No transactions recorded"
          emptyDescription="Track income and expenses using Bangladesh (bKash, Nagad) or US (Stripe, Card) payment methods."
          emptyAction={
            canWrite ? (
              <Button size="sm" onClick={openCreateModal}>
                <CreditCard className="mr-1.5 h-4 w-4" />
                {t("addTransaction")}
              </Button>
            ) : undefined
          }
        />
      )}

      {/* Record Transaction Modal */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("addTransaction")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Type *</Label>
                <Select
                  value={form.type}
                  onValueChange={(v) => setForm({ ...form, type: v as "INCOME" | "EXPENSE" })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="INCOME">INCOME</SelectItem>
                    <SelectItem value="EXPENSE">EXPENSE</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Amount ({currency}) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  min={0.01}
                  required
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Category *</Label>
                <Select
                  value={form.category}
                  onValueChange={(v) => setForm({ ...form, category: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TX_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Payment Method *</Label>
                <Select
                  value={form.paymentMethod}
                  onValueChange={(v) => setForm({ ...form, paymentMethod: v })}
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
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) =>
                    setForm({
                      ...form,
                      status: v as "PENDING" | "COMPLETED" | "FAILED" | "CANCELLED",
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="COMPLETED">COMPLETED</SelectItem>
                    <SelectItem value="PENDING">PENDING</SelectItem>
                    <SelectItem value="FAILED">FAILED</SelectItem>
                    <SelectItem value="CANCELLED">CANCELLED</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{tCommon("date")}</Label>
                <Input
                  type="date"
                  value={form.transactionDate}
                  onChange={(e) => setForm({ ...form, transactionDate: e.target.value })}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Reference / Transaction ID</Label>
                <Input
                  value={form.reference}
                  onChange={(e) => setForm({ ...form, reference: e.target.value })}
                  placeholder="TRX-BKASH-883921"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Description</Label>
                <Textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                {tCommon("cancel")}
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? tCommon("saving") : tCommon("save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        loading={deleting}
        onConfirm={async () => {
          if (!deleteId) return;
          try {
            await deleteTx(deleteId).unwrap();
            toast.success("Transaction deleted");
            setDeleteId(null);
          } catch (err) {
            toast.error(getErrorMessage(err, "Failed to delete transaction"));
          }
        }}
      />
    </div>
  );
}
