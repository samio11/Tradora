import { Prisma, ShipmentStatus } from "@prisma/client";
import prisma from "../../app/config/prisma";
import { AppError } from "../../app/errors/AppError";
import { buildPaginationMeta, parsePagination } from "../../app/utils/pagination";
import { invalidateOrgCache } from "../../integrations/redis/redis.service";
import { logActivity } from "../../shared/helpers/activity.helper";
import { toPrismaDecimal } from "../../shared/helpers/decimal.helper";
import { createNotification } from "../../shared/helpers/notification.helper";
import { generateOrderNumber } from "../../shared/helpers/sanitize.helper";

interface TrackingEvent {
  status: ShipmentStatus;
  location?: string | null;
  note?: string | null;
  timestamp: string;
}

const createShipment = async (
  organizationId: string,
  userId: string,
  payload: {
    salesOrderId: string;
    warehouseId: string;
    carrier: string;
    trackingNumber?: string | null;
    shippingCost?: number;
    estimatedDeliveryDate?: string | null;
    notes?: string;
  }
) => {
  const [salesOrder, warehouse] = await Promise.all([
    prisma.salesOrder.findFirst({
      where: { id: payload.salesOrderId, organizationId, deletedAt: null },
    }),
    prisma.warehouse.findFirst({
      where: { id: payload.warehouseId, organizationId, deletedAt: null },
    }),
  ]);

  if (!salesOrder) throw new AppError(404, "Sales order not found in organization");
  if (!warehouse) throw new AppError(404, "Warehouse not found in organization");
  if (salesOrder.status === "CANCELLED") {
    throw new AppError(400, "Cannot create shipment for a cancelled sales order");
  }

  const shipmentNumber = generateOrderNumber("SHP");
  const initialEvents: TrackingEvent[] = [
    {
      status: "PENDING",
      location: warehouse.city ?? warehouse.name,
      note: "Shipment created and awaiting preparation",
      timestamp: new Date().toISOString(),
    },
  ];

  const shipment = await prisma.$transaction(async (tx) => {
    const created = await tx.shipment.create({
      data: {
        organizationId,
        shipmentNumber,
        salesOrderId: payload.salesOrderId,
        warehouseId: payload.warehouseId,
        carrier: payload.carrier,
        trackingNumber: payload.trackingNumber ?? null,
        shippingCost: toPrismaDecimal(payload.shippingCost ?? 0),
        estimatedDeliveryDate: payload.estimatedDeliveryDate
          ? new Date(payload.estimatedDeliveryDate)
          : null,
        notes: payload.notes ?? null,
        trackingEvents: initialEvents as unknown as Prisma.InputJsonValue,
        createdById: userId,
      },
      include: {
        salesOrder: {
          select: {
            id: true,
            orderNumber: true,
            customer: { select: { id: true, name: true, city: true, country: true } },
          },
        },
        warehouse: { select: { id: true, name: true, code: true } },
      },
    });

    await logActivity({
      organizationId,
      userId,
      action: "SHIPMENT_CREATED",
      entityType: "Shipment",
      entityId: created.id,
      metadata: { shipmentNumber, carrier: payload.carrier },
      tx,
    });

    return created;
  });

  await invalidateOrgCache(organizationId, ["analytics"]);
  return shipment;
};

const listShipments = async (organizationId: string, query: Record<string, unknown>) => {
  const { page, limit, skip, sortBy, sortOrder, search } = parsePagination(
    query,
    ["createdAt", "estimatedDeliveryDate", "status"]
  );

  const isDelayedFilter = query.delayed === "true";

  const where: Prisma.ShipmentWhereInput = {
    organizationId,
    ...(typeof query.status === "string" && query.status
      ? { status: query.status as ShipmentStatus }
      : {}),
    ...(typeof query.salesOrderId === "string" && query.salesOrderId
      ? { salesOrderId: query.salesOrderId }
      : {}),
    ...(isDelayedFilter
      ? {
          estimatedDeliveryDate: { lt: new Date() },
          status: { notIn: ["DELIVERED", "RETURNED"] },
        }
      : {}),
    ...(search
      ? {
          OR: [
            { shipmentNumber: { contains: search, mode: "insensitive" } },
            { trackingNumber: { contains: search, mode: "insensitive" } },
            { carrier: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.shipment.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        salesOrder: {
          select: {
            id: true,
            orderNumber: true,
            customer: { select: { id: true, name: true, city: true, country: true } },
          },
        },
        warehouse: { select: { id: true, name: true, code: true } },
      },
    }),
    prisma.shipment.count({ where }),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
};

const getShipmentById = async (organizationId: string, id: string) => {
  const shipment = await prisma.shipment.findFirst({
    where: { id, organizationId },
    include: {
      salesOrder: {
        include: {
          customer: true,
          items: { include: { product: { select: { id: true, name: true, sku: true } } } },
        },
      },
      warehouse: true,
    },
  });

  if (!shipment) throw new AppError(404, "Shipment not found");
  return shipment;
};

const updateShipment = async (
  organizationId: string,
  userId: string,
  id: string,
  payload: {
    status?: ShipmentStatus;
    carrier?: string;
    trackingNumber?: string | null;
    location?: string;
    note?: string;
    estimatedDeliveryDate?: string | null;
    actualDeliveryDate?: string | null;
  }
) => {
  const existing = await prisma.shipment.findFirst({
    where: { id, organizationId },
  });
  if (!existing) throw new AppError(404, "Shipment not found");

  const nextStatus = payload.status ?? existing.status;
  const existingEvents = Array.isArray(existing.trackingEvents)
    ? (existing.trackingEvents as unknown as TrackingEvent[])
    : [];

  const updatedEvents: TrackingEvent[] =
    payload.status || payload.note || payload.location
      ? [
          ...existingEvents,
          {
            status: nextStatus,
            location: payload.location ?? null,
            note: payload.note ?? `Status updated to ${nextStatus}`,
            timestamp: new Date().toISOString(),
          },
        ]
      : existingEvents;

  const actualDeliveryDate =
    payload.actualDeliveryDate !== undefined
      ? payload.actualDeliveryDate
        ? new Date(payload.actualDeliveryDate)
        : null
      : nextStatus === "DELIVERED" && !existing.actualDeliveryDate
        ? new Date()
        : existing.actualDeliveryDate;

  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.shipment.update({
      where: { id },
      data: {
        status: nextStatus,
        ...(payload.carrier !== undefined ? { carrier: payload.carrier } : {}),
        ...(payload.trackingNumber !== undefined ? { trackingNumber: payload.trackingNumber } : {}),
        ...(payload.estimatedDeliveryDate !== undefined
          ? {
              estimatedDeliveryDate: payload.estimatedDeliveryDate
                ? new Date(payload.estimatedDeliveryDate)
                : null,
            }
          : {}),
        actualDeliveryDate,
        trackingEvents: updatedEvents as unknown as Prisma.InputJsonValue,
      },
      include: {
        salesOrder: { select: { id: true, orderNumber: true } },
        warehouse: { select: { id: true, name: true } },
      },
    });

    if (nextStatus === "IN_TRANSIT" || nextStatus === "OUT_FOR_DELIVERY") {
      await tx.salesOrder.updateMany({
        where: { id: existing.salesOrderId, status: { in: ["CONFIRMED", "PROCESSING"] } },
        data: { status: "SHIPPED" },
      });
    } else if (nextStatus === "DELIVERED") {
      await tx.salesOrder.updateMany({
        where: { id: existing.salesOrderId, status: { in: ["CONFIRMED", "PROCESSING", "SHIPPED"] } },
        data: { status: "DELIVERED" },
      });
    }

    if (payload.status && payload.status !== existing.status) {
      await createNotification({
        organizationId,
        type: "SHIPMENT_UPDATE",
        title: `Shipment ${existing.shipmentNumber}: ${nextStatus}`,
        message: `Shipment ${existing.shipmentNumber} via ${saved.carrier} is now ${nextStatus}.`,
        metadata: { shipmentId: existing.id, shipmentNumber: existing.shipmentNumber },
        tx,
      });
    }

    await logActivity({
      organizationId,
      userId,
      action: "SHIPMENT_UPDATED",
      entityType: "Shipment",
      entityId: id,
      metadata: { status: nextStatus },
      tx,
    });

    return saved;
  });

  await invalidateOrgCache(organizationId, ["analytics"]);
  return updated;
};

export const shipmentsService = {
  createShipment,
  listShipments,
  getShipmentById,
  updateShipment,
};
