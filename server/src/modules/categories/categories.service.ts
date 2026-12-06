import { Prisma } from "@prisma/client";
import prisma from "../../app/config/prisma.js";
import { AppError } from "../../app/errors/AppError.js";
import { buildPaginationMeta, parsePagination } from "../../app/utils/pagination.js";
import { invalidateOrgCache } from "../../integrations/redis/redis.service.js";
import { logActivity } from "../../shared/helpers/activity.helper.js";
import { slugify } from "../../shared/helpers/sanitize.helper.js";

const createCategory = async (
  organizationId: string,
  userId: string,
  payload: { name: string; description?: string }
) => {
  const baseSlug = slugify(payload.name) || "category";
  const existingSlug = await prisma.category.findFirst({
    where: { organizationId, slug: baseSlug, deletedAt: null },
  });
  const slug = existingSlug ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

  const category = await prisma.category.create({
    data: {
      organizationId,
      name: payload.name,
      slug,
      description: payload.description,
    },
  });

  await logActivity({
    organizationId,
    userId,
    action: "CATEGORY_CREATED",
    entityType: "Category",
    entityId: category.id,
  });
  await invalidateOrgCache(organizationId, ["analytics"]);
  return category;
};

const listCategories = async (organizationId: string, query: Record<string, unknown>) => {
  const { page, limit, skip, sortBy, sortOrder, search } = parsePagination(
    query,
    ["createdAt", "updatedAt", "name"]
  );

  const where: Prisma.CategoryWhereInput = {
    organizationId,
    deletedAt: null,
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { description: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.category.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        _count: { select: { products: { where: { deletedAt: null } } } },
      },
    }),
    prisma.category.count({ where }),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
};

const getCategoryById = async (organizationId: string, id: string) => {
  const category = await prisma.category.findFirst({
    where: { id, organizationId, deletedAt: null },
    include: {
      _count: { select: { products: { where: { deletedAt: null } } } },
    },
  });
  if (!category) throw new AppError(404, "Category not found");
  return category;
};

const updateCategory = async (
  organizationId: string,
  userId: string,
  id: string,
  payload: { name?: string; description?: string }
) => {
  const existing = await prisma.category.findFirst({
    where: { id, organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError(404, "Category not found");

  const updated = await prisma.category.update({
    where: { id },
    data: {
      ...(payload.name ? { name: payload.name, slug: slugify(payload.name) || existing.slug } : {}),
      ...(payload.description !== undefined ? { description: payload.description } : {}),
    },
  });

  await logActivity({
    organizationId,
    userId,
    action: "CATEGORY_UPDATED",
    entityType: "Category",
    entityId: id,
  });
  return updated;
};

const deleteCategory = async (organizationId: string, userId: string, id: string) => {
  const existing = await prisma.category.findFirst({
    where: { id, organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError(404, "Category not found");

  const deleted = await prisma.category.update({
    where: { id },
    data: { deletedAt: new Date(), slug: `${existing.slug}-deleted-${Date.now()}` },
  });

  await logActivity({
    organizationId,
    userId,
    action: "CATEGORY_DELETED",
    entityType: "Category",
    entityId: id,
  });
  return deleted;
};

export const categoriesService = {
  createCategory,
  listCategories,
  getCategoryById,
  updateCategory,
  deleteCategory,
};
