import pino from "pino";
import pinoHttp from "pino-http";
import config from "./index.js";

const usePrettyTransport = config.NODE_ENV === "development" && process.env.VERCEL !== "1";

export const logger = pino({
  level: config.NODE_ENV === "test" ? "silent" : config.NODE_ENV === "production" ? "info" : "debug",
  transport: usePrettyTransport
    ? {
        target: "pino-pretty",
        options: {
          colorize: true,
          translateTime: "SYS:standard",
          ignore: "pid,hostname",
        },
      }
    : undefined,
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "res.headers['set-cookie']",
      "*.password",
      "*.token",
      "*.secret",
    ],
    censor: "[REDACTED]",
  },
});

export const httpLogger = pinoHttp({
  logger,
  autoLogging: config.NODE_ENV !== "test",
});
