import rateLimit from "express-rate-limit";
import RedisStore from "rate-limit-redis";
import config from "../config/index.js";
import { getRedisClient } from "../../integrations/redis/redis.service.js";

const buildStore = (prefix: string) => {
  const client = getRedisClient();
  if (!client) return undefined;

  return new RedisStore({
    sendCommand: (...args: string[]) => client.sendCommand(args),
    prefix: `tradora:rl:${prefix}:`,
  });
};

export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: config.NODE_ENV === "test" ? 10000 : 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => config.NODE_ENV === "test",
  store: buildStore("api"),
  message: {
    success: false,
    message: "Too many requests from this IP. Please try again later.",
  },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.NODE_ENV === "test" ? 10000 : 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => config.NODE_ENV === "test",
  store: buildStore("auth"),
  message: {
    success: false,
    message: "Too many authentication attempts. Please wait and try again.",
  },
});

export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: config.NODE_ENV === "test" ? 10000 : 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => config.NODE_ENV === "test",
  store: buildStore("ai"),
  message: {
    success: false,
    message: "AI assistant rate limit reached. Please wait a minute.",
  },
});
