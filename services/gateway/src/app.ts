import helmet from "@fastify/helmet";
import fastifyStatic from "@fastify/static";
import { ServiceName, type StatusResponse } from "@rollwise/contracts";
import { createService } from "@rollwise/service-kit";

const STATUS_CACHE_MS = 2000;

export interface GatewayOptions {
  logLevel: string;
  services: Record<ServiceName, string>;
  webRoot?: string | undefined;
}

async function isUp(url: string): Promise<boolean> {
  try {
    const response = await fetch(new URL("/health/ready", url), {
      signal: AbortSignal.timeout(2500),
    });
    await response.body?.cancel();
    return response.ok;
  } catch {
    return false;
  }
}

export async function createGateway(options: GatewayOptions) {
  const app = createService({ name: "gateway", logLevel: options.logLevel });

  // SEC-10: only our own scripts, styles and connections are allowed.
  await app.register(helmet, {
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        baseUri: ["'none'"],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        imgSrc: ["'self'", "data:", "blob:"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
      },
    },
  });

  async function readStatus(): Promise<StatusResponse> {
    const services = await Promise.all(
      ServiceName.options.map(async (name) => ({
        name,
        status: (await isUp(options.services[name])) ? ("up" as const) : ("down" as const),
      })),
    );
    const ok = services.every(({ status }) => status === "up");
    return { status: ok ? "ok" : "degraded", services };
  }

  // Shared for a moment, so that many visitors cannot flood the services behind it.
  let cached: { until: number; status: Promise<StatusResponse> } | undefined;
  app.get("/api/v1/status", (_, reply) => {
    if (!cached || cached.until < Date.now()) {
      cached = { until: Date.now() + STATUS_CACHE_MS, status: readStatus() };
    }
    reply.header("cache-control", "no-store");
    return cached.status;
  });

  if (options.webRoot) await app.register(fastifyStatic, { root: options.webRoot });

  return app;
}
