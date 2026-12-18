import type { FastifyBaseLogger } from "fastify";
import pg from "pg";
import { createClient } from "redis";

export interface HealthCheck {
  name: string;
  check: () => Promise<unknown>;
}

export function connectDatabase(url: string, log: FastifyBaseLogger) {
  const pool = new pg.Pool({
    connectionString: url,
    max: 5,
    connectionTimeoutMillis: 2000,
    query_timeout: 5000,
  });
  // Without a listener, a dropped idle connection would crash the process.
  pool.on("error", (error) => {
    log.error({ err: error }, "database connection lost");
  });
  const health: HealthCheck = { name: "database", check: () => pool.query("SELECT 1") };
  return { pool, health, close: () => pool.end() };
}

export function connectRedis(url: string, log: FastifyBaseLogger) {
  const client = createClient({ url, disableOfflineQueue: true });
  client.on("error", (error: unknown) => {
    log.error({ err: error }, "redis connection error");
  });
  // Not awaited: the client keeps retrying, and the health check reports "down" meanwhile.
  client.connect().catch((error: unknown) => {
    log.error({ err: error }, "redis connection failed");
  });
  const health: HealthCheck = { name: "redis", check: () => client.ping() };
  return {
    client,
    health,
    close: () => {
      client.destroy();
      return Promise.resolve();
    },
  };
}
