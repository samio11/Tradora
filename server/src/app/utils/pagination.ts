import { PaginationMeta } from "../../shared/interfaces/index.js";

export interface PaginationOptions {
  page: number;
  limit: number;
  skip: number;
  sortBy: string;
  sortOrder: "asc" | "desc";
  search?: string;
}

export const parsePagination = (
  query: Record<string, unknown>,
  allowedSortFields: string[] = ["createdAt", "updatedAt", "name"],
  defaultSortBy = "createdAt"
): PaginationOptions => {
  const pageRaw = Number(query.page);
  const limitRaw = Number(query.limit);
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1;
  const limit =
    Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(Math.floor(limitRaw), 100) : 10;
  const skip = (page - 1) * limit;

  const requestedSortBy = typeof query.sortBy === "string" ? query.sortBy : defaultSortBy;
  const sortBy = allowedSortFields.includes(requestedSortBy) ? requestedSortBy : defaultSortBy;
  const sortOrder = query.sortOrder === "asc" ? "asc" : "desc";
  const search = typeof query.search === "string" && query.search.trim() ? query.search.trim() : undefined;

  return { page, limit, skip, sortBy, sortOrder, search };
};

export const buildPaginationMeta = (
  page: number,
  limit: number,
  total: number
): PaginationMeta => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});
