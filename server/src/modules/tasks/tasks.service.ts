import { Prisma, Role, TaskStatus } from "@prisma/client";
import prisma from "../../app/config/prisma.js";
import { AppError } from "../../app/errors/AppError.js";
import { buildPaginationMeta, parsePagination } from "../../app/utils/pagination.js";
import { assertOrganizationAssignee } from "../../shared/helpers/assignment.helper.js";
import { logActivity } from "../../shared/helpers/activity.helper.js";

const listTasks = async (
  organizationId: string,
  userId: string,
  role: Role,
  query: Record<string, unknown>
) => {
  const { page, limit, skip, sortBy, sortOrder, search } = parsePagination(
    query,
    ["createdAt", "dueDate", "status", "title"]
  );
  const where: Prisma.TaskWhereInput = {
    organizationId,
    ...(role === "STAFF" ? { assignedToId: userId } : {}),
    ...(typeof query.status === "string" ? { status: query.status as TaskStatus } : {}),
    ...(search ? { title: { contains: search, mode: "insensitive" } } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.task.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        assignedTo: { select: { id: true, name: true, image: true } },
        createdBy: { select: { id: true, name: true } },
      },
    }),
    prisma.task.count({ where }),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
};

const createTask = async (
  organizationId: string,
  userId: string,
  payload: {
    title: string;
    description?: string | null;
    assignedToId: string;
    dueDate?: string | null;
  }
) => {
  const assignedToId = await assertOrganizationAssignee(organizationId, payload.assignedToId);
  const task = await prisma.task.create({
    data: {
      organizationId,
      title: payload.title,
      description: payload.description ?? null,
      assignedToId: assignedToId!,
      createdById: userId,
      dueDate: payload.dueDate ? new Date(payload.dueDate) : null,
    },
    include: {
      assignedTo: { select: { id: true, name: true, image: true } },
      createdBy: { select: { id: true, name: true } },
    },
  });
  await logActivity({
    organizationId,
    userId,
    action: "TASK_ASSIGNED",
    entityType: "Task",
    entityId: task.id,
    metadata: { assignedToId },
  });
  return task;
};

const updateTask = async (
  organizationId: string,
  taskId: string,
  userId: string,
  role: Role,
  payload: {
    title?: string;
    description?: string | null;
    status?: TaskStatus;
    assignedToId?: string;
    dueDate?: string | null;
  }
) => {
  const task = await prisma.task.findFirst({
    where: {
      id: taskId,
      organizationId,
      ...(role === "STAFF" ? { assignedToId: userId } : {}),
    },
  });
  if (!task) throw new AppError(404, "Task not found");
  if (role === "STAFF" && (payload.assignedToId || payload.title || payload.description || payload.dueDate)) {
    throw new AppError(403, "STAFF can update only the status of their assigned tasks");
  }
  if (role === "STAFF" && payload.status === "CANCELLED") {
    throw new AppError(403, "STAFF cannot cancel assigned tasks");
  }
  const assignedToId = payload.assignedToId
    ? await assertOrganizationAssignee(organizationId, payload.assignedToId)
    : undefined;
  const updated = await prisma.task.update({
    where: { id: taskId },
    data: {
      ...(payload.title !== undefined ? { title: payload.title } : {}),
      ...(payload.description !== undefined ? { description: payload.description } : {}),
      ...(payload.status !== undefined ? { status: payload.status } : {}),
      ...(assignedToId ? { assignedToId } : {}),
      ...(payload.dueDate !== undefined
        ? { dueDate: payload.dueDate ? new Date(payload.dueDate) : null }
        : {}),
    },
    include: {
      assignedTo: { select: { id: true, name: true, image: true } },
      createdBy: { select: { id: true, name: true } },
    },
  });
  await logActivity({
    organizationId,
    userId,
    action: "TASK_UPDATED",
    entityType: "Task",
    entityId: taskId,
    metadata: { status: updated.status },
  });
  return updated;
};

export const tasksService = { listTasks, createTask, updateTask };
