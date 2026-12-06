"use client";

import { useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { FileText, RefreshCw, Search, Trash2, Upload } from "lucide-react";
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
import { useUser } from "@/context/UserContext";
import { hasPermission } from "@/lib/constants";
import {
  getErrorMessage,
  useDeleteDocumentMutation,
  useGetDocumentsQuery,
  useReprocessDocumentMutation,
  useUploadDocumentMutation,
} from "@/store/api/tradoraApi";
import { DocumentRecord } from "@/types";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function DocumentsPage() {
  const t = useTranslations("modules");
  const tCommon = useTranslations("common");
  const { activeOrganization, memberRole } = useUser();

  const canUpload = hasPermission(memberRole, "ai:documents_write");
  const canDelete = hasPermission(memberRole, "ai:documents_delete");

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");

  const { data, isLoading, isError, refetch } = useGetDocumentsQuery(
    { page, limit: 10, ...(search ? { search } : {}) },
    { skip: !activeOrganization }
  );

  const [uploadDocument, { isLoading: uploading }] = useUploadDocumentMutation();
  const [reprocessDocument, { isLoading: reprocessing }] = useReprocessDocumentMutation();
  const [deleteDocument, { isLoading: deleting }] = useDeleteDocumentMutation();

  const [uploadOpen, setUploadOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      toast.error("Please select a PDF, DOCX, TXT, or CSV file");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File size exceeds 10MB limit");
      return;
    }

    const fd = new FormData();
    fd.append("file", file);
    if (title.trim()) fd.append("title", title.trim());

    try {
      await uploadDocument(fd).unwrap();
      toast.success("Document uploaded, chunked, and indexed for AI RAG");
      setUploadOpen(false);
      setTitle("");
      setFile(null);
    } catch (err) {
      toast.error(getErrorMessage(err, "Document upload failed"));
    }
  };

  const columns: ColumnDef<DocumentRecord>[] = [
    {
      accessorKey: "title",
      header: "Document",
      cell: ({ row }) => (
        <div>
          <p className="font-medium">{row.original.title}</p>
          <p className="text-xs text-muted-foreground">{row.original.fileName}</p>
          {row.original.errorMessage && (
            <p className="mt-0.5 text-[11px] text-destructive">{row.original.errorMessage}</p>
          )}
        </div>
      ),
    },
    {
      accessorKey: "fileType",
      header: "Format",
      cell: ({ row }) => (
        <Badge variant="outline" className="font-mono text-[11px]">
          {row.original.fileType}
        </Badge>
      ),
    },
    {
      accessorKey: "fileSize",
      header: "Size",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">{formatBytes(row.original.fileSize)}</span>
      ),
    },
    {
      accessorKey: "chunkCount",
      header: "Vector Chunks",
      cell: ({ row }) => (
        <Badge variant="secondary" className="text-xs">
          {row.original.chunkCount} chunks
        </Badge>
      ),
    },
    {
      accessorKey: "status",
      header: tCommon("status"),
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      accessorKey: "createdAt",
      header: "Uploaded",
      cell: ({ row }) => (
        <div className="text-xs text-muted-foreground">
          <p>{new Date(row.original.createdAt).toLocaleDateString()}</p>
          <p className="text-[11px]">{row.original.uploadedBy?.name}</p>
        </div>
      ),
    },
    {
      id: "actions",
      header: tCommon("actions"),
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          {canUpload && (
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              disabled={reprocessing}
              title="Reprocess embeddings"
              onClick={async () => {
                try {
                  await reprocessDocument(row.original.id).unwrap();
                  toast.success("Document reprocessed and re-indexed");
                } catch (err) {
                  toast.error(getErrorMessage(err, "Reprocess failed"));
                }
              }}
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          )}
          {canDelete && (
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-destructive"
              onClick={() => setDeleteId(row.original.id)}
              aria-label="Delete document"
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
        title={t("documentsTitle")}
        subtitle={t("documentsSubtitle")}
        icon={<FileText className="h-5 w-5" />}
        actions={
          canUpload && (
            <Button size="sm" onClick={() => setUploadOpen(true)} className="gap-1.5">
              <Upload className="h-4 w-4" />
              {t("uploadDocument")}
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
          emptyTitle="No documents in knowledge base"
          emptyDescription="Upload supplier contracts, SOPs, shipping policies, or product CSVs for the AI RAG assistant."
          emptyAction={
            canUpload ? (
              <Button size="sm" onClick={() => setUploadOpen(true)}>
                <FileText className="mr-1.5 h-4 w-4" />
                {t("uploadDocument")}
              </Button>
            ) : undefined
          }
        />
      )}

      {/* Upload Document Modal */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("uploadDocument")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpload} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Document Title (optional)</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Supplier Master Agreement 2026"
              />
            </div>
            <div className="space-y-1.5">
              <Label>File (PDF, DOCX, TXT, CSV — max 10MB) *</Label>
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border/80 p-6 text-center transition hover:border-primary/50 hover:bg-primary/[0.03]">
                <span className="mb-2 grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Upload className="h-5 w-5" />
                </span>
                <span className="text-xs font-medium">
                  {file ? file.name : "Click to select document"}
                </span>
                {file && (
                  <span className="mt-1 text-[11px] text-muted-foreground">
                    {formatBytes(file.size)}
                  </span>
                )}
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,.csv"
                  className="sr-only"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setUploadOpen(false)}>
                {tCommon("cancel")}
              </Button>
              <Button type="submit" disabled={uploading || !file}>
                {uploading ? "Extracting & Embedding..." : t("uploadDocument")}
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
            await deleteDocument(deleteId).unwrap();
            toast.success("Document and vector chunks deleted");
            setDeleteId(null);
          } catch (err) {
            toast.error(getErrorMessage(err, "Failed to delete document"));
          }
        }}
      />
    </div>
  );
}
