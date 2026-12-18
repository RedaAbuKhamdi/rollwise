import type { ErrorCode, ErrorResponse } from "@rollwise/contracts";
import Fastify, { type FastifyBaseLogger, type FastifyInstance } from "fastify";
import { dataConfig, loadConfig } from "./config.ts";
import { connectDatabase, connectRedis, type HealthCheck } from "./data.ts";

const CHECK_TIMEOUT_MS = 1500;

/** An expected failure that is safe to show to the caller. */
export class AppError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly params: ErrorResponse["error"]["params"];

  constructor(status: number, code: ErrorCode, params: ErrorResponse["error"]["params"] = {}) {
    super(code);
    this.status = status;
    this.code = code;
    this.params = params;
  }
}

const errorBody = (code: ErrorCode, params: ErrorResponse["error"]["params"] = {}) =>
  ({ error: { code, params } }) satisfies ErrorResponse;

function codeForStatus(status: number): ErrorCode {
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  return "invalid_request";
}

async function isHealthy({ check }: HealthCheck): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error("timeout"));
    }, CHECK_TIMEOUT_MS);
  });
  try {
    await Promise.race([check(), timeout]);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export function createService(options: {
  name: string;
  logLevel: string;
  checks?: (log: FastifyBaseLogger) => HealthCheck[];
}): FastifyInstance {
  const app = Fastify({
    logger: {
      level: options.logLevel,
      name: options.name,
      redact: ["req.headers.authorization", "req.headers.cookie", "res.headers['set-cookie']"],
    },
    bodyLimit: 64 * 1024,
  });
  const checks = options.checks?.(app.log) ?? [];

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.code(error.status).send(errorBody(error.code, error.params));
    }
    const status = (error as { statusCode?: number }).statusCode ?? 500;
    if (status >= 400 && status < 500) {
      return reply.code(status).send(errorBody(codeForStatus(status)));
    }
    request.log.error({ err: error }, "unexpected error");
    return reply.code(500).send(errorBody("internal"));
  });
  app.setNotFoundHandler((_, reply) => reply.code(404).send(errorBody("not_found")));

  app.get("/health/live", { logLevel: "warn" }, () => ({ status: "up" }));
  app.get("/health/ready", { logLevel: "warn" }, async (_, reply) => {
    const results = await Promise.all(
      checks.map(async (check) => [check.name, (await isHealthy(check)) ? "up" : "down"] as const),
    );
    const ready = results.every(([, status]) => status === "up");
    return reply
      .code(ready ? 200 : 503)
      .send({ status: ready ? "up" : "down", checks: Object.fromEntries(results) });
  });

  return app;
}

/** Starts listening and shuts down cleanly when the container stops. */
export async function listen(app: FastifyInstance, config: { HOST: string; PORT: number }) {
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => {
      app.log.info({ signal }, "shutting down");
      app.close().then(
        () => process.exit(0),
        () => process.exit(1),
      );
    });
  }
  await app.listen({ host: config.HOST, port: config.PORT });
}

/** Starts a service that has its own database schema and uses the event bus. */
export async function startDataService(name: string) {
  const config = loadConfig(dataConfig);
  const closers: (() => Promise<void>)[] = [];
  const app = createService({
    name,
    logLevel: config.LOG_LEVEL,
    checks: (log) => {
      const database = connectDatabase(config.DATABASE_URL, log);
      const redis = connectRedis(config.REDIS_URL, log);
      closers.push(database.close, redis.close);
      return [database.health, redis.health];
    },
  });
  app.addHook("onClose", async () => {
    await Promise.all(closers.map((close) => close()));
  });
  await listen(app, config);
}

export function exitOnError(promise: Promise<unknown>) {
  promise.catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
