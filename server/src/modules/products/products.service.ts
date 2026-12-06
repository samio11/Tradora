import { EntityStatus, Prisma, Role } from "@prisma/client";
import prisma from "../../app/config/prisma.js";
import { AppError } from "../../app/errors/AppError.js";
import { buildPaginationMeta, parsePagination } from "../../app/utils/pagination.js";
import { uploadImageBuffer } from "../../integrations/cloudinary/cloudinary.service.js";
import { invalidateOrgCache } from "../../integrations/redis/redis.service.js";
import { logActivity } from "../../shared/helpers/activity.helper.js";
import { toPrismaDecimal } from "../../shared/helpers/decimal.helper.js";

const createProduct = async (
  organizationId: string,
  userId: string,
  payload: Record<string, unknown>,
  files?: Express.Multer.File[]
) => {
  if (payload.categoryId) {
    const category = await prisma.category.findFirst({
      where: { id: String(payload.categoryId), organizationId, deletedAt: null },
    });
    if (!category) throw new AppError(404, "Category not found in this organization");
  }

  let images: string[] = Array.isArray(payload.images) ? (payload.images as string[]) : [];
  if (files && files.length > 0) {
    const uploaded = await Promise.all(
      files.map((file) =>
        uploadImageBuffer(file.buffer, `products/${organizationId}`, file.originalname)
      )
    );
    images = [...images, ...uploaded.map((u) => u.url)];
  }

  const product = await prisma.product.create({
    data: {
      organizationId,
      categoryId: (payload.categoryId as string | undefined) || null,
      name: String(payload.name),
      sku: String(payload.sku),
      barcode: (payload.barcode as string | undefined) || null,
      description: (payload.description as string | undefined) || null,
      unit: String(payload.unit ?? "pcs"),
      costPrice: toPrismaDecimal(payload.costPrice as number),
      sellingPrice: toPrismaDecimal(payload.sellingPrice as number),
      minStockLevel: Number(payload.minStockLevel ?? 10),
      status: (payload.status as EntityStatus | undefined) ?? "ACTIVE",
      images,
    },
    include: {
      category: { select: { id: true, name: true } },
    },
  });

  await logActivity({
    organizationId,
    userId,
    action: "PRODUCT_CREATED",
    entityType: "Product",
    entityId: product.id,
    metadata: { name: product.name, sku: product.sku },
  });
  await invalidateOrgCache(organizationId, ["analytics", "inventory"]);
  return product;
};

const listProducts = async (
  organizationId: string,
  query: Record<string, unknown>,
  role?: Role
) => {
  const { page, limit, skip, sortBy, sortOrder, search } = parsePagination(
    query,
    ["createdAt", "updatedAt", "name", "sku", "sellingPrice", "costPrice"]
  );

  const where: Prisma.ProductWhereInput = {
    organizationId,
    deletedAt: null,
    ...(typeof query.categoryId === "string" && query.categoryId
      ? { categoryId: query.categoryId }
      : {}),
    ...(typeof query.status === "string" && query.status
      ? { status: query.status as EntityStatus }
      : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { sku: { contains: search, mode: "insensitive" } },
            { barcode: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        category: { select: { id: true, name: true } },
        inventories: {
          select: {
            quantity: true,
            reservedQuantity: true,
            warehouseId: true,
          },
        },
      },
    }),
    prisma.product.count({ where }),
  ]);

  const enriched = products.map((p) => {
    const totalStock = p.inventories.reduce((acc, inv) => acc + inv.quantity, 0);
    const totalReserved = p.inventories.reduce((acc, inv) => acc + inv.reservedQuantity, 0);
    return {
      ...p,
      totalStock,
      availableStock: totalStock - totalReserved,
      isLowStock: totalStock <= p.minStockLevel,
    };
  });

  const filtered =
    query.lowStock === "true" ? enriched.filter((item) => item.isLowStock) : enriched;
  const visible =
    role === "STAFF"
      ? filtered.map(({ costPrice, ...product }) => product)
      : filtered;

  return { items: visible, meta: buildPaginationMeta(page, limit, total) };
};

const getProductById = async (organizationId: string, id: string, role?: Role) => {
  const product = await prisma.product.findFirst({
    where: { id, organizationId, deletedAt: null },
    include: {
      category: true,
      inventories: {
        include: {
          warehouse: { select: { id: true, name: true, code: true } },
        },
      },
    },
  });

  if (!product) throw new AppError(404, "Product not found");

  const totalStock = product.inventories.reduce((acc, inv) => acc + inv.quantity, 0);
  const totalReserved = product.inventories.reduce((acc, inv) => acc + inv.reservedQuantity, 0);

  const result = {
    ...product,
    totalStock,
    availableStock: totalStock - totalReserved,
    isLowStock: totalStock <= product.minStockLevel,
  };
  if (role === "STAFF") {
    const { costPrice, ...visibleProduct } = result;
    return visibleProduct;
  }
  return result;
};

const updateProduct = async (
  organizationId: string,
  userId: string,
  id: string,
  payload: Record<string, unknown>,
  files?: Express.Multer.File[],
  role?: Role
) => {
  if (
    role === "MANAGER" &&
    (payload.costPrice !== undefined || payload.sellingPrice !== undefined)
  ) {
    throw new AppError(403, "Managers cannot change product pricing");
  }
  const existing = await prisma.product.findFirst({
    where: { id, organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError(404, "Product not found");

  if (payload.categoryId) {
    const category = await prisma.category.findFirst({
      where: { id: String(payload.categoryId), organizationId, deletedAt: null },
    });
    if (!category) throw new AppError(404, "Category not found in this organization");
  }

  let images: string[] | undefined = Array.isArray(payload.images)
    ? (payload.images as string[])
    : undefined;
  if (files && files.length > 0) {
    const uploaded = await Promise.all(
      files.map((file) =>
        uploadImageBuffer(file.buffer, `products/${organizationId}`, file.originalname)
      )
    );
    images = [...(images ?? existing.images), ...uploaded.map((u) => u.url)];
  }

  const updateData: Prisma.ProductUncheckedUpdateInput = {
    ...(payload.name !== undefined ? { name: String(payload.name) } : {}),
    ...(payload.sku !== undefined ? { sku: String(payload.sku) } : {}),
    ...(payload.barcode !== undefined ? { barcode: (payload.barcode as string | null) || null } : {}),
    ...(payload.categoryId !== undefined
      ? { categoryId: (payload.categoryId as string | null) || null }
      : {}),
    ...(payload.description !== undefined
      ? { description: (payload.description as string | null) || null }
      : {}),
    ...(payload.unit !== undefined ? { unit: String(payload.unit) } : {}),
    ...(payload.costPrice !== undefined ? { costPrice: toPrismaDecimal(payload.costPrice as number) } : {}),
    ...(payload.sellingPrice !== undefined
      ? { sellingPrice: toPrismaDecimal(payload.sellingPrice as number) }
      : {}),
    ...(payload.minStockLevel !== undefined ? { minStockLevel: Number(payload.minStockLevel) } : {}),
    ...(payload.status !== undefined ? { status: payload.status as EntityStatus } : {}),
    ...(images !== undefined ? { images } : {}),
  };

  const updated = await prisma.product.update({
    where: { id },
    data: updateData,
    include: { category: { select: { id: true, name: true } } },
  });

  await logActivity({
    organizationId,
    userId,
    action: "PRODUCT_UPDATED",
    entityType: "Product",
    entityId: id,
  });
  await invalidateOrgCache(organizationId, ["analytics", "inventory"]);
  return updated;
};

const deleteProduct = async (organizationId: string, userId: string, id: string) => {
  const existing = await prisma.product.findFirst({
    where: { id, organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError(404, "Product not found");

  const archived = await prisma.product.update({
    where: { id },
    data: {
      status: "ARCHIVED",
      deletedAt: new Date(),
      sku: `${existing.sku}-archived-${Date.now()}`,
    },
  });

  await logActivity({
    organizationId,
    userId,
    action: "PRODUCT_ARCHIVED",
    entityType: "Product",
    entityId: id,
  });
  await invalidateOrgCache(organizationId, ["analytics", "inventory"]);
  return archived;
};

export const productsService = {
  createProduct,
  listProducts,
  getProductById,
  updateProduct,
  deleteProduct,
};
