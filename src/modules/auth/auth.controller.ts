import { Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../../app/config/auth.js";
import prisma from "../../app/config/prisma.js";
import { AppError } from "../../app/errors/AppError.js";
import { catchAsync } from "../../app/utils/catchAsync.js";
import { sendResponse } from "../../app/utils/sendResponse.js";

const forwardSetCookies = (webResponse: globalThis.Response, res: Response): void => {
  const headersAny = webResponse.headers as unknown as {
    getSetCookie?: () => string[];
  };
  const setCookies = headersAny.getSetCookie?.() ?? [];
  if (setCookies.length > 0) {
    res.setHeader("set-cookie", setCookies);
  } else {
    const singleCookie = webResponse.headers.get("set-cookie");
    if (singleCookie) {
      res.setHeader("set-cookie", singleCookie);
    }
  }
};

export const register = catchAsync(async (req: Request, res: Response) => {
  const { name, email, password, phone, preferredLanguage } = req.body;

  const webResponse = await auth.api.signUpEmail({
    body: {
      name,
      email,
      password,
      phone,
      preferredLanguage: preferredLanguage ?? "en",
    },
    headers: fromNodeHeaders(req.headers),
    asResponse: true,
  });

  forwardSetCookies(webResponse, res);
  const data = (await webResponse.json().catch(() => ({}))) as Record<string, unknown>;

  if (!webResponse.ok) {
    throw new AppError(
      webResponse.status,
      String(data.message || "Registration failed")
    );
  }

  sendResponse(res, {
    statusCode: 201,
    message: "User registered successfully",
    data,
  });
});

export const login = catchAsync(async (req: Request, res: Response) => {
  const { email, password } = req.body;

  const webResponse = await auth.api.signInEmail({
    body: { email, password },
    headers: fromNodeHeaders(req.headers),
    asResponse: true,
  });

  forwardSetCookies(webResponse, res);
  const data = (await webResponse.json().catch(() => ({}))) as Record<string, unknown>;

  if (!webResponse.ok) {
    throw new AppError(
      webResponse.status || 401,
      String(data.message || "Invalid email or password")
    );
  }

  sendResponse(res, {
    statusCode: 200,
    message: "Login successful",
    data,
  });
});

export const logout = catchAsync(async (req: Request, res: Response) => {
  const webResponse = await auth.api.signOut({
    headers: fromNodeHeaders(req.headers),
    asResponse: true,
  });

  forwardSetCookies(webResponse, res);

  sendResponse(res, {
    statusCode: 200,
    message: "Logged out successfully",
    data: null,
  });
});

export const getMe = catchAsync(async (req: Request, res: Response) => {
  if (!req.authUser) {
    throw new AppError(401, "Authentication required");
  }

  const memberships = await prisma.organizationMember.findMany({
    where: {
      userId: req.authUser.id,
      organization: { deletedAt: null },
    },
    include: {
      organization: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const activeOrg =
    memberships.find((m) => m.organizationId === req.authUser?.activeOrganizationId)
      ?.organization ??
    memberships[0]?.organization ??
    null;

  sendResponse(res, {
    statusCode: 200,
    message: "Authenticated user fetched",
    data: {
      user: req.authUser,
      activeOrganization: activeOrg,
      organizations: memberships.map((m) => ({
        role: m.role,
        organization: m.organization,
      })),
    },
  });
});

export const authController = {
  register,
  login,
  logout,
  getMe,
};
