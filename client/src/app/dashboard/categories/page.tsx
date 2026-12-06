"use client";

import { useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { FolderTree, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable } from "@/components/shared/DataTable";
import { PageHeader } from "@/components/shared/PageHeader";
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
import { Textarea } from "@/components/ui/textarea";
import { useUser } from "@/context/UserContext";
import { hasPermission } from "@/lib/constants";
import {
  getErrorMessage,
  useCreateCategoryMutation,
  useDeleteCategoryMutation,
  useGetCategoriesQuery,
  useUpdateCategoryMutation,
} from "@/store/api/tradoraApi";
import { Category } from "@/types";

export default function CategoriesPage() {
  const t = useTranslations("modules");
  const tCommon = useTranslations("common");
  const { activeOrganization, memberRole } = useUser();

  const canWrite = hasPermission(memberRole, "category:write");
  const canDelete = hasPermission(memberRole, "catalog:delete");

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");

  const { data, isLoading, isError, refetch } = useGetCategoriesQuery(
    { page, limit: 15, ...(search ? { search } : {}) },
    { skip: !activeOrganization }
  );

  const [createCategory, { isLoading: creating }] = useCreateCategoryMutation();
  const [updateCategory, { isLoading: updating }] = useUpdateCategoryMutation();
  const [deleteCategory, { isLoading: deleting }] = useDeleteCategoryMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setFormOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description ?? "");
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: name.trim(),
      ...(description.trim() ? { description: description.trim() } : {}),
    };
    try {
      if (editing) {
        await updateCategory({ id: editing.id, body: payload }).unwrap();
        toast.success("Category updated");
      } else {
        await createCategory(payload).unwrap();
        toast.success("Category created");
      }
      setFormOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to save category"));
    }
  };

  const columns: ColumnDef<Category>[] = [
    {
      accessorKey: "name",
      header: "Category Name",
      cell: ({ row }) => (
        <div>
          <p className="font-medium">{row.original.name}</p>
          <p className="text-xs text-muted-foreground">{row.original.slug}</p>
        </div>
      ),
    },
    {
      accessorKey: "description",
      header: "Description",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {row.original.description || "—"}
        </span>
      ),
    },
    {
      id: "products",
      header: "Products",
      cell: ({ row }) => (
        <Badge variant="secondary" className="text-xs">
          {row.original._count?.products ?? 0}
        </Badge>
      ),
    },
    {
      accessorKey: "createdAt",
      header: "Created",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {new Date(row.original.createdAt).toLocaleDateString()}
        </span>
      ),
    },
    {
      id: "actions",
      header: tCommon("actions"),
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          {canWrite && (
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              onClick={() => openEdit(row.original)}
              aria-label="Edit category"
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
              aria-label="Delete category"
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
        title={t("categoriesTitle")}
        subtitle={t("categoriesSubtitle")}
        icon={<FolderTree className="h-5 w-5" />}
        actions={
          canWrite && (
            <Button size="sm" onClick={openCreate} className="gap-1.5">
              <Plus className="h-4 w-4" />
              {t("addCategory")}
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
          emptyTitle="No categories yet"
          emptyDescription="Create categories to group products across your catalog."
          emptyAction={
            canWrite ? (
              <Button size="sm" onClick={openCreate}>
                <FolderTree className="mr-1.5 h-4 w-4" />
                {t("addCategory")}
              </Button>
            ) : undefined
          }
        />
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Category" : t("addCategory")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Category Name *</Label>
              <Input
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Raw Textiles & Yarn"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional category details..."
              />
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

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        loading={deleting}
        onConfirm={async () => {
          if (!deleteId) return;
          try {
            await deleteCategory(deleteId).unwrap();
            toast.success("Category deleted");
            setDeleteId(null);
          } catch (err) {
            toast.error(getErrorMessage(err, "Failed to delete category"));
          }
        }}
      />
    </div>
  );
}
