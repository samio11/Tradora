"use client";

import { useEffect, useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { AlertTriangle, Eye, ImagePlus, Package, Pencil, Plus, Search, Trash2, X } from "lucide-react";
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
import { formatCurrency, hasPermission } from "@/lib/constants";
import {
  getErrorMessage,
  useCreateProductMutation,
  useDeleteProductMutation,
  useGetCategoriesQuery,
  useGetProductsQuery,
  useUpdateProductMutation,
} from "@/store/api/tradoraApi";
import { Product } from "@/types";

const EMPTY_FORM = {
  name: "",
  sku: "",
  barcode: "",
  categoryId: "NONE",
  unit: "pcs",
  costPrice: "0",
  sellingPrice: "0",
  minStockLevel: "10",
  status: "ACTIVE" as "ACTIVE" | "INACTIVE" | "ARCHIVED",
  description: "",
};

export default function ProductsPage() {
  const t = useTranslations("modules");
  const tCommon = useTranslations("common");
  const { activeOrganization, memberRole } = useUser();
  const currency = activeOrganization?.currency ?? "BDT";

  const canWrite = hasPermission(memberRole, "catalog:write");
  const canDelete = hasPermission(memberRole, "catalog:delete");

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const { data, isLoading, isError, refetch } = useGetProductsQuery(
    {
      page,
      limit: 10,
      ...(search ? { search } : {}),
      ...(categoryFilter !== "ALL" ? { categoryId: categoryFilter } : {}),
      ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
    },
    { skip: !activeOrganization }
  );

  const { data: catData } = useGetCategoriesQuery(
    { limit: 100 },
    { skip: !activeOrganization }
  );

  const [createProduct, { isLoading: creating }] = useCreateProductMutation();
  const [updateProduct, { isLoading: updating }] = useUpdateProductMutation();
  const [deleteProduct, { isLoading: deleting }] = useDeleteProductMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [retainedImages, setRetainedImages] = useState<string[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [viewing, setViewing] = useState<Product | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const categories = catData?.data ?? [];

  useEffect(() => {
    const urls = imageFiles.map((file) => URL.createObjectURL(file));
    setImagePreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [imageFiles]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setImageFiles([]);
    setRetainedImages([]);
    setFormOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name,
      sku: p.sku,
      barcode: p.barcode ?? "",
      categoryId: p.categoryId ?? "NONE",
      unit: p.unit,
      costPrice: p.costPrice,
      sellingPrice: p.sellingPrice,
      minStockLevel: String(p.minStockLevel),
      status: p.status,
      description: p.description ?? "",
    });
    setImageFiles([]);
    setRetainedImages(p.images ?? []);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append("name", form.name.trim());
    fd.append("sku", form.sku.trim());
    if (form.barcode.trim()) fd.append("barcode", form.barcode.trim());
    if (form.categoryId !== "NONE") fd.append("categoryId", form.categoryId);
    fd.append("unit", form.unit.trim() || "pcs");
    fd.append("costPrice", String(Number(form.costPrice || 0)));
    fd.append("sellingPrice", String(Number(form.sellingPrice || 0)));
    fd.append("minStockLevel", String(Number(form.minStockLevel || 0)));
    fd.append("status", form.status);
    if (form.description.trim()) fd.append("description", form.description.trim());
    fd.append("images", JSON.stringify(retainedImages));
    for (const file of imageFiles) {
      fd.append("images", file);
    }

    try {
      if (editing) {
        await updateProduct({ id: editing.id, body: fd }).unwrap();
        toast.success("Product updated");
      } else {
        await createProduct(fd).unwrap();
        toast.success("Product created");
      }
      setFormOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to save product"));
    }
  };

  const columns: ColumnDef<Product>[] = [
    {
      accessorKey: "name",
      header: "Product",
      cell: ({ row }) => {
        const thumb = row.original.images?.[0];
        return (
          <div className="flex items-center gap-3">
            {thumb ? (
              <RemoteImage
                src={thumb}
                alt={row.original.name}
                fallback={<Package className="h-4 w-4" aria-hidden="true" />}
                className="h-10 w-10 shrink-0 rounded-lg border object-cover"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-muted text-muted-foreground">
                <Package className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate font-medium">{row.original.name}</p>
              <p className="font-mono text-[11px] text-muted-foreground">
                {row.original.sku}
                {row.original.barcode ? ` · ${row.original.barcode}` : ""}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      id: "category",
      header: "Category",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {row.original.category?.name ?? "Uncategorized"}
        </span>
      ),
    },
    {
      accessorKey: "costPrice",
      header: "Cost / Price",
      cell: ({ row }) => (
        <div className="text-xs">
          <p className="font-medium">{formatCurrency(row.original.sellingPrice, currency)}</p>
          <p className="text-muted-foreground">
            Cost: {formatCurrency(row.original.costPrice, currency)}
          </p>
        </div>
      ),
    },
    {
      id: "stock",
      header: "Stock",
      cell: ({ row }) => {
        const qty = row.original.totalStock ?? 0;
        const low = row.original.isLowStock || qty <= row.original.minStockLevel;
        return (
          <div className="flex items-center gap-1.5 text-xs">
            <span className="font-semibold">
              {qty} {row.original.unit}
            </span>
            {low && (
              <Badge variant="outline" className="border-warning/40 bg-warning/10 text-[10px] text-warning">
                <AlertTriangle className="mr-1 h-3 w-3" />
                Low
              </Badge>
            )}
          </div>
        );
      },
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
            onClick={() => setViewing(row.original)}
            aria-label="View product"
          >
            <Eye className="h-4 w-4" />
          </Button>
          {canWrite && (
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              onClick={() => openEdit(row.original)}
              aria-label="Edit product"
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
              aria-label="Archive product"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Package className="h-5 w-5" />}
        title={t("productsTitle")}
        subtitle={t("productsSubtitle")}
        actions={
          canWrite && (
            <Button size="sm" onClick={openCreate} className="gap-1.5">
              <Plus className="h-4 w-4" />
              {t("addProduct")}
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
          value={categoryFilter}
          onValueChange={(v) => {
            setCategoryFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-48">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{tCommon("all")} Categories</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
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
          emptyTitle="No products found"
          emptyDescription="Add SKUs with cost and selling prices to start managing inventory and orders."
          emptyAction={
            canWrite ? (
              <Button size="sm" onClick={openCreate}>
                <Package className="mr-1.5 h-4 w-4" />
                {t("addProduct")}
              </Button>
            ) : undefined
          }
        />
      )}

      {/* Create / Edit Product Modal */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Product" : t("addProduct")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Product Name *</Label>
                <Input
                  required
                  minLength={2}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Combed Cotton Yarn 40s"
                />
              </div>
              <div className="space-y-1.5">
                <Label>SKU *</Label>
                <Input
                  required
                  minLength={2}
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  placeholder="YRN-CTN-40S"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Barcode</Label>
                <Input
                  value={form.barcode}
                  onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select
                  value={form.categoryId}
                  onValueChange={(v) => setForm({ ...form, categoryId: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Uncategorized</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Unit *</Label>
                <Select
                  value={form.unit}
                  onValueChange={(v) => setForm({ ...form, unit: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pcs">pcs</SelectItem>
                    <SelectItem value="kg">kg</SelectItem>
                    <SelectItem value="box">box</SelectItem>
                    <SelectItem value="meter">meter</SelectItem>
                    <SelectItem value="liter">liter</SelectItem>
                    <SelectItem value="set">set</SelectItem>
                    <SelectItem value="roll">roll</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Cost Price ({currency}) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  min={0}
                  required
                  value={form.costPrice}
                  onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Selling Price ({currency}) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  min={0}
                  required
                  value={form.sellingPrice}
                  onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Minimum Stock Level *</Label>
                <Input
                  type="number"
                  min={0}
                  required
                  value={form.minStockLevel}
                  onChange={(e) => setForm({ ...form, minStockLevel: e.target.value })}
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
                <Label>Description</Label>
                <Textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Product Images (up to 5)</Label>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border/80 p-4 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/[0.03]">
                  <ImagePlus className="h-4 w-4" />
                  <span>
                    {retainedImages.length + imageFiles.length < 5
                      ? `Add images (${retainedImages.length + imageFiles.length}/5)`
                      : "Maximum of 5 images selected"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    multiple
                    className="sr-only"
                    onChange={(e) => {
                      const remaining = Math.max(5 - retainedImages.length - imageFiles.length, 0);
                      const picked = Array.from(e.target.files ?? []);
                      const accepted = picked.filter(
                        (file) =>
                          ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type) &&
                          file.size <= 5 * 1024 * 1024
                      );
                      if (accepted.length !== picked.length) {
                        toast.error("Use JPEG, PNG, WebP, or GIF images up to 5 MB each.");
                      }
                      if (picked.length > remaining) {
                        toast.error(`You can add ${remaining} more image${remaining === 1 ? "" : "s"}.`);
                      }
                      setImageFiles((current) => [
                        ...current,
                        ...accepted.slice(0, remaining),
                      ]);
                      e.currentTarget.value = "";
                    }}
                  />
                </label>
                {(retainedImages.length > 0 || imageFiles.length > 0) && (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {retainedImages.map((src, idx) => (
                      <div key={`${src}-${idx}`} className="group relative aspect-square">
                        <RemoteImage
                          src={src}
                          alt={`Product image ${idx + 1}`}
                          fallback={<Package className="h-5 w-5" aria-hidden="true" />}
                          className="h-full w-full rounded-lg border object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setRetainedImages((current) => current.filter((_, i) => i !== idx))
                          }
                          className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/70 text-white opacity-100 shadow transition-opacity sm:opacity-0 sm:group-hover:opacity-100"
                          aria-label={`Remove product image ${idx + 1}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    {imageFiles.map((file, idx) => (
                      <div key={`${file.name}-${file.size}-${idx}`} className="group relative aspect-square">
                        <img
                          src={imagePreviews[idx]}
                          alt={file.name}
                          className="h-full w-full rounded-lg border object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setImageFiles((current) => current.filter((_, i) => i !== idx))
                          }
                          className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/70 text-white opacity-100 shadow transition-opacity sm:opacity-0 sm:group-hover:opacity-100"
                          aria-label={`Remove ${file.name}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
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

      {/* Product View Modal */}
      <Dialog open={Boolean(viewing)} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{viewing?.name}</DialogTitle>
          </DialogHeader>
          {viewing && (
            <div className="space-y-4 text-sm">
              {viewing.images.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {viewing.images.map((src, i) => (
                    <RemoteImage
                      key={i}
                      src={src}
                      alt={viewing.name}
                      fallback={<Package className="h-6 w-6" aria-hidden="true" />}
                      className="h-24 w-24 shrink-0 rounded-lg border object-cover"
                    />
                  ))}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3 text-xs">
                <div>
                  <p className="text-muted-foreground">SKU</p>
                  <p className="font-mono font-medium">{viewing.sku}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Category</p>
                  <p className="font-medium">{viewing.category?.name ?? "Uncategorized"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Cost Price</p>
                  <p className="font-medium">{formatCurrency(viewing.costPrice, currency)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Selling Price</p>
                  <p className="font-medium">{formatCurrency(viewing.sellingPrice, currency)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Total Stock</p>
                  <p className="font-medium">
                    {viewing.totalStock ?? 0} {viewing.unit}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Min Threshold</p>
                  <p className="font-medium">
                    {viewing.minStockLevel} {viewing.unit}
                  </p>
                </div>
              </div>
              {viewing.description && (
                <p className="text-xs text-muted-foreground">{viewing.description}</p>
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
            await deleteProduct(deleteId).unwrap();
            toast.success("Product archived");
            setDeleteId(null);
          } catch (err) {
            toast.error(getErrorMessage(err, "Failed to archive product"));
          }
        }}
      />
    </div>
  );
}
