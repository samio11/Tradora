import { createClient, RedisClientType } from "redis";
import config from "../../app/config/index.js";
import { logger } from "../../app/config/logger.js";

let redisClient: RedisClientType | null = null;
let isRedisReady = false;

export const initRedis = async (): Promise<RedisClientType | null> => {
  if (config.NODE_ENV === "test") {
    return null;
  }

  try {
    const rawUrl = config.REDIS_URL.trim();
    const hasScheme = rawUrl.startsWith("redis://") || rawUrl.startsWith("rediss://");

    const client: RedisClientType = hasScheme
      ? createClient({
          url: rawUrl,
          socket: {
            reconnectStrategy: (retries) => (retries > 3 ? false : Math.min(retries * 200, 1000)),
          },
        })
      : createClient({
          username: config.REDIS_USERNAME || undefined,
          password: config.REDIS_PASSWORD || undefined,
          socket: {
            host: rawUrl || config.REDIS_HOST,
            port: config.REDIS_PORT,
            reconnectStrategy: (retries) => (retries > 3 ? false : Math.min(retries * 200, 1000)),
          },
        });

    client.on("error", (err) => {
      isRedisReady = false;
      logger.warn({ err: err.message }, "Redis client error");
    });

    client.on("ready", () => {
      isRedisReady = true;
      logger.info("Redis connected and ready");
    });

    await client.connect();
    redisClient = client;
    isRedisReady = client.isReady;
    return client;
  } catch (err) {
    isRedisReady = false;
    logger.warn(
      { err: err instanceof Error ? err.message : err },
      "Redis unavailable — running without Redis cache"
    );
    return null;
  }
};

export const getRedisClient = (): RedisClientType | null =>
  isRedisReady && redisClient ? redisClient : null;

export const buildOrgCacheKey = (orgId: string, namespace: string, suffix = "default"): string => {
  if (!orgId) {
    throw new Error("Organization ID is required for org-scoped cache keys");
  }
  return `tradora:org:${orgId}:${namespace}:${suffix}`;
};

export const getOrgCache = async <T>(
  orgId: string,
  namespace: string,
  suffix = "default"
): Promise<T | null> => {
  const client = getRedisClient();
  if (!client) return null;

  try {
    const raw = await client.get(buildOrgCacheKey(orgId, namespace, suffix));
    return raw ? (JSON.parse(raw) as T) : null;
  } catch (err) {
    logger.warn({ err }, "Failed reading from Redis cache");
    return null;
  }
};

export const setOrgCache = async (
  orgId: string,
  namespace: string,
  data: unknown,
  ttlSeconds = 120,
  suffix = "default"
): Promise<void> => {
  const client = getRedisClient();
  if (!client) return;

  try {
    await client.setEx(buildOrgCacheKey(orgId, namespace, suffix), ttlSeconds, JSON.stringify(data));
  } catch (err) {
    logger.warn({ err }, "Failed writing to Redis cache");
  }
};

export const invalidateOrgCache = async (orgId: string, namespaces?: string[]): Promise<void> => {
  const client = getRedisClient();
  if (!client) return;

  try {
    const expanded =
      namespaces && namespaces.length > 0
        ? Array.from(new Set([...namespaces, "ai"]))
        : [];
    const patterns =
      expanded.length > 0
        ? expanded.map((ns) => `tradora:org:${orgId}:${ns}:*`)
        : [`tradora:org:${orgId}:*`];

    for (const pattern of patterns) {
      const keys = await client.keys(pattern);
      if (keys.length > 0) {
        await client.del(keys);
      }
    }
  } catch (err) {
    logger.warn({ err }, "Failed invalidating Redis org cache");
  }
};

export const closeRedis = async (): Promise<void> => {
  if (redisClient && redisClient.isOpen) {
    await redisClient.quit();
    isRedisReady = false;
  }
};
