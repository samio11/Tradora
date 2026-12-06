import { Server } from "http";
import app from "./app.js";
import config from "./app/config/index.js";
import { logger } from "./app/config/logger.js";
import prisma from "./app/config/prisma.js";
import { closeRedis, initRedis } from "./integrations/redis/redis.service.js";

let server: Server;

async function startServer() {
  try {
    await prisma.$connect();
    logger.info("PostgreSQL connected via Prisma");

    await initRedis();

    server = app.listen(config.PORT, () => {
      logger.info(`Tradora server listening on port ${config.PORT} (${config.NODE_ENV})`);
    });
  } catch (err) {
    logger.fatal({ err }, "Failed to start server");
    process.exit(1);
  }
}

void startServer();

const gracefulShutdown = async (signal: string) => {
  logger.info({ signal }, "Shutting down gracefully");
  if (server) {
    server.close(async () => {
      await closeRedis();
      await prisma.$disconnect();
      process.exit(0);
    });
  } else {
    await closeRedis();
    await prisma.$disconnect();
    process.exit(0);
  }
};

process.on("unhandledRejection", (err) => {
  logger.error({ err }, "Unhandled Rejection");
  void gracefulShutdown("unhandledRejection");
});

process.on("uncaughtException", (err) => {
  logger.error({ err }, "Uncaught Exception");
  void gracefulShutdown("uncaughtException");
});

process.on("SIGTERM", () => {
  void gracefulShutdown("SIGTERM");
});

process.on("SIGINT", () => {
  void gracefulShutdown("SIGINT");
});
