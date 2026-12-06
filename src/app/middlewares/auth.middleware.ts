import { NextFunction, Request, Response } from "express";
import { Role } from "@prisma/client";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../config/auth.js";
import prisma from "../config/prisma.js";
import { AppError } from "../errors/AppError.js";
import { Permission, ROLE_PERMISSIONS } from "../../shared/constants/rbac.js";

export const authenticate = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const sessionData = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!sessionData || !sessionData.user || !sessionData.session) {
      throw new AppError(401, "Authentication required");
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: sessionData.user.id },
    });

    if (!dbUser) {
      throw new AppError(401, "Authenticated user record not found");
    }

    req.authUser = {
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      emailVerified: dbUser.emailVerified,
      image: dbUser.image,
      phone: dbUser.phone,
      preferredLanguage: dbUser.preferredLanguage,
      preferredTheme: dbUser.preferredTheme,
      activeOrganizationId: dbUser.activeOrganizationId,
    };

    req.authSession = {
      id: sessionData.session.id,
      token: sessionData.session.token,
      expiresAt: sessionData.session.expiresAt,
      userId: sessionData.session.userId,
    };
    req.rawUser = dbUser;

    next();
  } catch (err) {
    next(err instanceof AppError ? err : new AppError(401, "Invalid or expired session"));
  }
};

export const requireOrg = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.authUser) {
      throw new AppError(401, "Authentication required");
    }

    const headerOrgId = req.headers["x-organization-id"];
    const requestedOrgId =
      typeof headerOrgId === "string" && headerOrgId.trim()
        ? headerOrgId.trim()
        : req.authUser.activeOrganizationId;

    if (!requestedOrgId) {
      throw new AppError(
        400,
        "No active organization selected. Provide x-organization-id header or switch organization."
      );
    }

    const membership = await prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: requestedOrgId,
          userId: req.authUser.id,
        },
      },
      include: {
        organization: true,
      },
    });

    if (!membership || membership.organization.deletedAt !== null) {
      throw new AppError(403, "You do not have access to this organization");
    }

    const org = membership.organization;
    req.organization = {
      id: org.id,
      name: org.name,
      slug: org.slug,
      country: org.country,
      currency: org.currency,
      timezone: org.timezone,
      defaultTaxRate: org.defaultTaxRate.toString(),
      allowNegativeStock: org.allowNegativeStock,
    };
    req.rawOrganization = org;
    req.memberRole = membership.role;

    next();
  } catch (err) {
    next(err);
  }
};

export const requireRole = (...allowedRoles: Role[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.memberRole) {
      return next(new AppError(403, "Organization membership role is missing"));
    }

    if (!allowedRoles.includes(req.memberRole)) {
      return next(
        new AppError(403, `Access denied. Required role: ${allowedRoles.join(" or ")}`)
      );
    }

    next();
  };
};

export const requirePermission = (permission: Permission) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.memberRole) {
      return next(new AppError(403, "Organization membership role is missing"));
    }

    const allowed = ROLE_PERMISSIONS[req.memberRole]?.has(permission) ?? false;
    if (!allowed) {
      return next(new AppError(403, `Insufficient permissions for action: ${permission}`));
    }

    next();
  };
};

export const requireAnyPermission = (...permissions: Permission[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.memberRole) {
      return next(new AppError(403, "Organization membership role is missing"));
    }

    const allowed = permissions.some((permission) =>
      ROLE_PERMISSIONS[req.memberRole!]?.has(permission)
    );
    if (!allowed) {
      return next(
        new AppError(403, `Insufficient permissions. Required one of: ${permissions.join(", ")}`)
      );
    }

    next();
  };
};
