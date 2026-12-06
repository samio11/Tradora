import { Prisma, Role, ShipmentStatus } from "@prisma/client";
import prisma from "../../app/config/prisma.js";
import { AppError } from "../../app/errors/AppError.js";
import { buildPaginationMeta, parsePagination } from "../../app/utils/pagination.js";
import { invalidateOrgCache } from "../../integrations/redis/redis.service.js";
import { logActivity } from "../../shared/helpers/activity.helper.js";
import { toPrismaDecimal } from "../../shared/helpers/decimal.helper.js";
import { createNotification } from "../../shared/helpers/notification.helper.js";
import { generateOrderNumber } from "../../shared/helpers/sanitize.helper.js";
import { assertOrganizationAssignee } from "../../shared/helpers/assignment.helper.js";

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
    assignedToId?: string | null;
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
  const assignedToId = await assertOrganizationAssignee(
    organizationId,
    payload.assignedToId ?? salesOrder.assignedToId
  );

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
        assignedToId,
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

const listShipments = async (
  organizationId: string,
  query: Record<string, unknown>,
  userId?: string,
  role?: Role
) => {
  const { page, limit, skip, sortBy, sortOrder, search } = parsePagination(
    query,
    ["createdAt", "estimatedDeliveryDate", "status"]
  );

  const isDelayedFilter = query.delayed === "true";

  const where: Prisma.ShipmentWhereInput = {
    organizationId,
    ...(role === "STAFF"
      ? {
          AND: [
            {
              OR: [
                { assignedToId: userId },
                { salesOrder: { assignedToId: userId } },
              ],
            },
          ],
        }
      : {}),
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
          AND: [
            ...(role === "STAFF"
              ? [
                  {
                    OR: [
                      { assignedToId: userId },
                      { salesOrder: { assignedToId: userId } },
                    ],
                  },
                ]
              : []),
            {
              OR: [
                { shipmentNumber: { contains: search, mode: "insensitive" } },
                { trackingNumber: { contains: search, mode: "insensitive" } },
                { carrier: { contains: search, mode: "insensitive" } },
              ],
            },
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

  const visibleItems =
    role === "STAFF" || role === "MANAGER"
      ? items.map(({ shippingCost, ...item }) => item)
      : items;
  return { items: visibleItems, meta: buildPaginationMeta(page, limit, total) };
};

const getShipmentById = async (
  organizationId: string,
  id: string,
  userId?: string,
  role?: Role
) => {
  const shipment = await prisma.shipment.findFirst({
    where: {
      id,
      organizationId,
      ...(role === "STAFF"
        ? {
            OR: [
              { assignedToId: userId },
              { salesOrder: { assignedToId: userId } },
            ],
          }
        : {}),
    },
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
  if (role !== "STAFF" && role !== "MANAGER") return shipment;
  const { shippingCost, salesOrder, ...visibleShipment } = shipment;
  const {
    subtotal,
    discountAmount,
    taxRate,
    taxAmount,
    shippingCost: orderShippingCost,
    grandTotal,
    paidAmount,
    paymentStatus,
    customer,
    items,
    ...visibleSalesOrder
  } = salesOrder;
  return {
    ...visibleShipment,
    salesOrder: {
      ...visibleSalesOrder,
      customer: {
        id: customer.id,
        name: customer.name,
        city: customer.city,
        country: customer.country,
        email: customer.email,
        phone: customer.phone,
      },
      items: items.map(({ unitPrice, totalPrice, ...item }) => item),
    },
  };
};

const updateShipment = async (
  organizationId: string,
  userId: string,
  id: string,
  memberRole: Role,
  payload: {
    status?: ShipmentStatus;
    carrier?: string;
    trackingNumber?: string | null;
    location?: string;
    note?: string;
    estimatedDeliveryDate?: string | null;
    actualDeliveryDate?: string | null;
    assignedToId?: string | null;
  }
) => {
  if (memberRole === "STAFF") {
    if (
      payload.carrier !== undefined ||
      payload.trackingNumber !== undefined ||
      payload.estimatedDeliveryDate !== undefined ||
      payload.actualDeliveryDate !== undefined ||
      payload.assignedToId !== undefined ||
      (payload.status !== undefined &&
        payload.status !== "PENDING" &&
        payload.status !== "PREPARING")
    ) {
      throw new AppError(403, "STAFF can update only preparation details on assigned shipments");
    }
  }
  const assignedToId =
    payload.assignedToId !== undefined
      ? await assertOrganizationAssignee(organizationId, payload.assignedToId)
      : undefined;
  const existing = await prisma.shipment.findFirst({
    where: {
      id,
      organizationId,
      ...(memberRole === "STAFF"
        ? {
            OR: [
              { assignedToId: userId },
              { salesOrder: { assignedToId: userId } },
            ],
          }
        : {}),
    },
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
        ...(payload.assignedToId !== undefined ? { assignedToId } : {}),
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
