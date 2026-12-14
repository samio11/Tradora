import cookieParser from "cookie-parser";
import cors from "cors";
import express, { Application, Request, Response } from "express";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { toNodeHandler } from "better-auth/node";
import config, { frontendOrigins } from "./app/config/index.js";
import { isOriginAllowed } from "./app/config/origins.js";
import { auth } from "./app/config/auth.js";
import { httpLogger } from "./app/config/logger.js";
import prisma from "./app/config/prisma.js";
import { swaggerSpec } from "./app/config/swagger.js";
import { globalErrorHandler } from "./app/middlewares/globalErrorHandler.js";
import { notFound } from "./app/middlewares/notFound.js";
import { apiRateLimiter } from "./app/middlewares/rateLimiter.js";
import { rootRouter } from "./app/routes/index.js";
import { getRedisClient } from "./integrations/redis/redis.service.js";
import { authCustomRoutes } from "./modules/auth/auth.routes.js";

const app: Application = express();

app.set("trust proxy", 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

// Origins permitted for browser cross-origin calls: configured frontend URLs
// (supporting `*` wildcards) plus the backend's own URL.
const allowedOrigins = [...frontendOrigins, config.BACKEND_URL];

app.use(
  cors({
    origin: (origin, callback) => callback(null, isOriginAllowed(origin, allowedOrigins)),
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-organization-id"],
  })
);

app.use(cookieParser());
app.use(httpLogger);

// Custom auth endpoints (/register, /login, /logout, /me)
app.use("/api/v1/auth", authCustomRoutes);

// Mount Better Auth handler BEFORE global express.json() so raw request streams remain intact
app.all("/api/v1/auth/*splat", toNodeHandler(auth));

// Standard JSON & URL-encoded body parsing for all remaining API routes
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

// Rate limiting for API routes
app.use("/api/v1", apiRateLimiter);

// Health check
app.get("/health", async (_req: Request, res: Response) => {
  let dbStatus = "down";
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbStatus = "up";
  } catch {
    dbStatus = "down";
  }

  const redisStatus = getRedisClient() ? "up" : "unavailable";

  res.status(dbStatus === "up" ? 200 : 503).json({
    success: dbStatus === "up",
    service: "tradora-server",
    timestamp: new Date().toISOString(),
    dependencies: {
      database: dbStatus,
      redis: redisStatus,
    },
  });
});

// Root welcome route
app.get("/", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "Tradora Supply Chain SaaS API is running",
    ...(config.NODE_ENV !== "production" ? { docsUrl: "/api/docs" } : {}),
    apiBaseUrl: "/api/v1",
  });
});

// Swagger OpenAPI Documentation — disabled in production to prevent information disclosure
if (config.NODE_ENV !== "production") {
  app.get("/api/docs.json", (_req: Request, res: Response) => {
    res.setHeader("Content-Type", "application/json");
    res.send(swaggerSpec);
  });
  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
}

// Feature routes
app.use("/api/v1", rootRouter);

// Error and 404 handlers
app.use(notFound);
app.use(globalErrorHandler);

export default app;
