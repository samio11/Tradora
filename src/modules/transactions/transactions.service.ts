import {
  Currency,
  PaymentMethod,
  Prisma,
  TransactionStatus,
  TransactionType,
} from "@prisma/client";
import Decimal from "decimal.js";
import prisma from "../../app/config/prisma.js";
import { AppError } from "../../app/errors/AppError.js";
import { buildPaginationMeta, parsePagination } from "../../app/utils/pagination.js";
import { invalidateOrgCache } from "../../integrations/redis/redis.service.js";
import { logActivity } from "../../shared/helpers/activity.helper.js";
import { toFixedMoney, toPrismaDecimal } from "../../shared/helpers/decimal.helper.js";

const createTransaction = async (
  organizationId: string,
  userId: string,
  currency: Currency,
  payload: {
    type: TransactionType;
    category: string;
    amount: number;
    paymentMethod: PaymentMethod;
    status?: TransactionStatus;
    purchaseOrderId?: string | null;
    salesOrderId?: string | null;
    reference?: string | null;
    description?: string | null;
    transactionDate?: string;
  }
) => {
  if (payload.purchaseOrderId) {
    const po = await prisma.purchaseOrder.findFirst({
      where: { id: payload.purchaseOrderId, organizationId, deletedAt: null },
    });
    if (!po) throw new AppError(404, "Linked purchase order not found in organization");
  }
  if (payload.salesOrderId) {
    const so = await prisma.salesOrder.findFirst({
      where: { id: payload.salesOrderId, organizationId, deletedAt: null },
    });
    if (!so) throw new AppError(404, "Linked sales order not found in organization");
  }

  const txRecord = await prisma.transaction.create({
    data: {
      organizationId,
      type: payload.type,
      category: payload.category,
      amount: toPrismaDecimal(payload.amount),
      currency,
      paymentMethod: payload.paymentMethod,
      status: payload.status ?? "COMPLETED",
      purchaseOrderId: payload.purchaseOrderId ?? null,
      salesOrderId: payload.salesOrderId ?? null,
      reference: payload.reference ?? null,
      description: payload.description ?? null,
      transactionDate: payload.transactionDate ? new Date(payload.transactionDate) : new Date(),
      createdById: userId,
    },
  });

  await logActivity({
    organizationId,
    userId,
    action: "TRANSACTION_RECORDED",
    entityType: "Transaction",
    entityId: txRecord.id,
    metadata: {
      type: txRecord.type,
      amount: txRecord.amount.toString(),
      paymentMethod: txRecord.paymentMethod,
    },
  });
  await invalidateOrgCache(organizationId, ["analytics"]);
  return txRecord;
};

const listTransactions = async (organizationId: string, query: Record<string, unknown>) => {
  const { page, limit, skip, sortBy, sortOrder, search } = parsePagination(
    query,
    ["transactionDate", "createdAt", "amount"]
  );

  const startDate =
    typeof query.startDate === "string" && query.startDate ? new Date(query.startDate) : undefined;
  const endDate =
    typeof query.endDate === "string" && query.endDate ? new Date(query.endDate) : undefined;

  const where: Prisma.TransactionWhereInput = {
    organizationId,
    ...(typeof query.type === "string" && query.type
      ? { type: query.type as TransactionType }
      : {}),
    ...(typeof query.paymentMethod === "string" && query.paymentMethod
      ? { paymentMethod: query.paymentMethod as PaymentMethod }
      : {}),
    ...(typeof query.status === "string" && query.status
      ? { status: query.status as TransactionStatus }
      : {}),
    ...(typeof query.category === "string" && query.category
      ? { category: { contains: query.category, mode: "insensitive" } }
      : {}),
    ...(startDate || endDate
      ? {
          transactionDate: {
            ...(startDate ? { gte: startDate } : {}),
            ...(endDate ? { lte: endDate } : {}),
          },
        }
      : {}),
    ...(search
      ? {
          OR: [
            { category: { contains: search, mode: "insensitive" } },
            { reference: { contains: search, mode: "insensitive" } },
            { description: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.transaction.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        purchaseOrder: { select: { id: true, orderNumber: true } },
        salesOrder: { select: { id: true, orderNumber: true } },
      },
    }),
    prisma.transaction.count({ where }),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
};

const getFinancialSummary = async (organizationId: string, query: Record<string, unknown>) => {
  const startDate =
    typeof query.startDate === "string" && query.startDate
      ? new Date(query.startDate)
      : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const endDate =
    typeof query.endDate === "string" && query.endDate ? new Date(query.endDate) : new Date();

  const records = await prisma.transaction.findMany({
    where: {
      organizationId,
      status: "COMPLETED",
      transactionDate: { gte: startDate, lte: endDate },
    },
  });

  let totalIncome = new Decimal(0);
  let totalExpense = new Decimal(0);
  const byCategory: Record<string, Decimal> = {};
  const byPaymentMethod: Record<string, Decimal> = {};

  for (const r of records) {
    const amt = new Decimal(r.amount.toString());
    if (r.type === "INCOME") {
      totalIncome = totalIncome.plus(amt);
    } else {
      totalExpense = totalExpense.plus(amt);
    }
    byCategory[r.category] = (byCategory[r.category] ?? new Decimal(0)).plus(amt);
    byPaymentMethod[r.paymentMethod] = (byPaymentMethod[r.paymentMethod] ?? new Decimal(0)).plus(amt);
  }

  return {
    startDate,
    endDate,
    totalIncome: toFixedMoney(totalIncome),
    totalExpense: toFixedMoney(totalExpense),
    netCashFlow: toFixedMoney(totalIncome.minus(totalExpense)),
    transactionCount: records.length,
    byCategory: Object.fromEntries(
      Object.entries(byCategory).map(([k, v]) => [k, toFixedMoney(v)])
    ),
    byPaymentMethod: Object.fromEntries(
      Object.entries(byPaymentMethod).map(([k, v]) => [k, toFixedMoney(v)])
    ),
  };
};

const updateTransaction = async (
  organizationId: string,
  userId: string,
  id: string,
  payload: Record<string, unknown>
) => {
  const existing = await prisma.transaction.findFirst({
    where: { id, organizationId },
  });
  if (!existing) throw new AppError(404, "Transaction not found");

  const updated = await prisma.transaction.update({
    where: { id },
    data: payload as Prisma.TransactionUncheckedUpdateInput,
  });

  await logActivity({
    organizationId,
    userId,
    action: "TRANSACTION_UPDATED",
    entityType: "Transaction",
    entityId: id,
  });
  await invalidateOrgCache(organizationId, ["analytics"]);
  return updated;
};

const deleteTransaction = async (organizationId: string, userId: string, id: string) => {
  const existing = await prisma.transaction.findFirst({
    where: { id, organizationId },
  });
  if (!existing) throw new AppError(404, "Transaction not found");
  if (existing.status === "COMPLETED") {
    throw new AppError(400, "Completed transactions cannot be deleted; mark as CANCELLED instead");
  }

  await prisma.transaction.delete({ where: { id } });

  await logActivity({
    organizationId,
    userId,
    action: "TRANSACTION_DELETED",
    entityType: "Transaction",
    entityId: id,
  });
  await invalidateOrgCache(organizationId, ["analytics"]);
};

export const transactionsService = {
  createTransaction,
  listTransactions,
  getFinancialSummary,
  updateTransaction,
  deleteTransaction,
};
