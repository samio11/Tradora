import { Request, Response } from "express";
import { catchAsync } from "../../app/utils/catchAsync.js";
import { sendResponse } from "../../app/utils/sendResponse.js";
import { analyticsService } from "./analytics.service.js";

const dashboard = catchAsync(async (req: Request, res: Response) => {
  const data = await analyticsService.getDashboardData(
    req.organization!.id,
    req.query as Record<string, unknown>,
    req.memberRole!,
    req.authUser!.id
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Dashboard analytics fetched successfully",
    data,
  });
});

const activities = catchAsync(async (req: Request, res: Response) => {
  const result = await analyticsService.listActivityLogs(
    req.organization!.id,
    req.query as Record<string, unknown>,
    req.memberRole!,
    req.authUser!.id
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Activity logs fetched successfully",
    meta: result.meta,
    data: result.items,
  });
});

const notifications = catchAsync(async (req: Request, res: Response) => {
  const result = await analyticsService.listNotifications(
    req.organization!.id,
    req.authUser!.id,
    req.memberRole!,
    req.query as Record<string, unknown>
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Notifications fetched successfully",
    meta: result.meta,
    data: { items: result.items, unreadCount: result.unreadCount },
  });
});

const readNotification = catchAsync(async (req: Request, res: Response) => {
  const data = await analyticsService.markNotificationRead(
    req.organization!.id,
    req.authUser!.id,
    String(req.params.id),
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Notification marked as read",
    data,
  });
});

const readAllNotifications = catchAsync(async (req: Request, res: Response) => {
  const data = await analyticsService.markAllNotificationsRead(
    req.organization!.id,
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "All notifications marked as read",
    data,
  });
});

export const analyticsController = {
  dashboard,
  activities,
  notifications,
  readNotification,
  readAllNotifications,
};
