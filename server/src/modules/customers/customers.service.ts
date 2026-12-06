import { EntityStatus, Prisma, Role } from "@prisma/client";
import prisma from "../../app/config/prisma.js";
import { AppError } from "../../app/errors/AppError.js";
import { buildPaginationMeta, parsePagination } from "../../app/utils/pagination.js";
import { invalidateOrgCache } from "../../integrations/redis/redis.service.js";
import { logActivity } from "../../shared/helpers/activity.helper.js";
import { addMoney, toFixedMoney } from "../../shared/helpers/decimal.helper.js";

const createCustomer = async (
  organizationId: string,
  userId: string,
  payload: Record<string, unknown>
) => {
  const customer = await prisma.customer.create({
    data: {
      ...(payload as Prisma.CustomerUncheckedCreateInput),
      email: payload.email === "" ? null : (payload.email as string | undefined),
      organizationId,
    },
  });

  await logActivity({
    organizationId,
    userId,
    action: "CUSTOMER_CREATED",
    entityType: "Customer",
    entityId: customer.id,
    metadata: { name: customer.name, country: customer.country },
  });
  await invalidateOrgCache(organizationId, ["analytics"]);
  return customer;
};

const listCustomers = async (
  organizationId: string,
  query: Record<string, unknown>,
  userId?: string,
  role?: Role
) => {
  const { page, limit, skip, sortBy, sortOrder, search } = parsePagination(
    query,
    ["createdAt", "updatedAt", "name", "country", "company"]
  );

  const where: Prisma.CustomerWhereInput = {
    organizationId,
    deletedAt: null,
    ...(role === "STAFF"
      ? { salesOrders: { some: { organizationId, assignedToId: userId, deletedAt: null } } }
      : {}),
    ...(typeof query.country === "string" && query.country
      ? { country: { contains: query.country, mode: "insensitive" } }
      : {}),
    ...(typeof query.status === "string" && query.status
      ? { status: query.status as EntityStatus }
      : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { company: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
            { phone: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.customer.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        ...(role === "STAFF"
          ? { _count: { select: { salesOrders: { where: { assignedToId: userId } } } } }
          : { _count: { select: { salesOrders: true } } }),
      },
    }),
    prisma.customer.count({ where }),
  ]);

  const visibleItems =
    role === "STAFF"
      ? items.map(({ notes, ...customer }) => customer)
      : items;
  return { items: visibleItems, meta: buildPaginationMeta(page, limit, total) };
};

const getCustomerById = async (
  organizationId: string,
  id: string,
  userId?: string,
  role?: Role
) => {
  const customer = await prisma.customer.findFirst({
    where: {
      id,
      organizationId,
      deletedAt: null,
      ...(role === "STAFF"
        ? { salesOrders: { some: { organizationId, assignedToId: userId, deletedAt: null } } }
        : {}),
    },
    include: {
      salesOrders: {
        where: {
          deletedAt: null,
          ...(role === "STAFF" ? { assignedToId: userId } : {}),
        },
        orderBy: { orderDate: "desc" },
        take: 25,
        select: {
          id: true,
          orderNumber: true,
          status: true,
          paymentStatus: true,
          currency: true,
          grandTotal: true,
          paidAmount: true,
          orderDate: true,
        },
      },
    },
  });

  if (!customer) throw new AppError(404, "Customer not found");

  if (role === "STAFF" || role === "MANAGER") {
    const salesOrders = customer.salesOrders.map(
      ({ paymentStatus, currency, grandTotal, paidAmount, ...order }) => order
    );
    if (role === "MANAGER") {
      return { ...customer, salesOrders };
    }
    return {
      ...customer,
      salesOrders,
    };
  }

  const totalOrderValue = addMoney(...customer.salesOrders.map((o) => o.grandTotal));
  const totalPaid = addMoney(...customer.salesOrders.map((o) => o.paidAmount));

  return {
    ...customer,
    paymentSummary: {
      totalOrderValue: toFixedMoney(totalOrderValue),
      totalPaid: toFixedMoney(totalPaid),
      outstandingBalance: toFixedMoney(totalOrderValue.minus(totalPaid)),
    },
  };
};

const updateCustomer = async (
  organizationId: string,
  userId: string,
  id: string,
  payload: Record<string, unknown>
) => {
  const existing = await prisma.customer.findFirst({
    where: { id, organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError(404, "Customer not found");

  const updated = await prisma.customer.update({
    where: { id },
    data: {
      ...(payload as Prisma.CustomerUncheckedUpdateInput),
      ...(payload.email === "" ? { email: null } : {}),
    },
  });

  await logActivity({
    organizationId,
    userId,
    action: "CUSTOMER_UPDATED",
    entityType: "Customer",
    entityId: id,
  });
  await invalidateOrgCache(organizationId, ["analytics"]);
  return updated;
};

const deleteCustomer = async (organizationId: string, userId: string, id: string) => {
  const existing = await prisma.customer.findFirst({
    where: { id, organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError(404, "Customer not found");

  const archived = await prisma.customer.update({
    where: { id },
    data: { status: "ARCHIVED", deletedAt: new Date() },
  });

  await logActivity({
    organizationId,
    userId,
    action: "CUSTOMER_ARCHIVED",
    entityType: "Customer",
    entityId: id,
  });
  await invalidateOrgCache(organizationId, ["analytics"]);
  return archived;
};

export const customersService = {
  createCustomer,
  listCustomers,
  getCustomerById,
  updateCustomer,
  deleteCustomer,
};
