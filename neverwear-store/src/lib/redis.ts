import IORedis from "ioredis";
const g = globalThis as unknown as { __redis?: IORedis; __qredis?: IORedis };

/** General-purpose client. Commands wait briefly for the connection, then fail fast if Redis is down. */
export function redis(): IORedis {
  if (!g.__redis) g.__redis = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", { maxRetriesPerRequest: 1, connectTimeout: 5000 });
  return g.__redis;
}
/** BullMQ requires maxRetriesPerRequest = null. */
export function queueConnection(): IORedis {
  if (!g.__qredis) g.__qredis = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", { maxRetriesPerRequest: null });
  return g.__qredis;
}
