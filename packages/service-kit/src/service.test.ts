import { ErrorResponse } from "@rollwise/contracts";
import { describe, expect, it } from "vitest";
import { AppError, createService, dataConfig, loadConfig, type HealthCheck } from "./index.ts";

const service = (...checks: HealthCheck[]) =>
  createService({ name: "test", logLevel: "silent", checks: () => checks });
const up: HealthCheck = { name: "good", check: () => Promise.resolve() };

describe("health", () => {
  it("is ready when every check passes", async () => {
    const response = await service(up).inject("/health/ready");
    expect(response.statusCode).toBe(200);
  });

  it("is live but not ready when a check fails", async () => {
    const bad = { name: "bad", check: () => Promise.reject(new Error("secret detail")) };
    const app = service(up, bad);
    expect((await app.inject("/health/live")).statusCode).toBe(200);
    const ready = await app.inject("/health/ready");
    expect(ready.statusCode).toBe(503);
    expect(ready.json()).toEqual({ status: "down", checks: { good: "up", bad: "down" } });
  });

  it("does not wait forever for a stuck check", async () => {
    const stuck = { name: "stuck", check: () => new Promise(() => undefined) };
    expect((await service(stuck).inject("/health/ready")).statusCode).toBe(503);
  });
});

describe("errors", () => {
  it("hides the details of unexpected errors", async () => {
    const app = service();
    app.get("/boom", () => {
      throw new Error("password=hunter2");
    });
    const response = await app.inject("/boom");
    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({ error: { code: "internal", params: {} } });
  });

  it("passes on expected errors", async () => {
    const app = service();
    app.get("/limited", () => {
      throw new AppError(429, "rate_limited", { seconds: 30 });
    });
    const response = await app.inject("/limited");
    expect(response.statusCode).toBe(429);
    expect(ErrorResponse.parse(response.json()).error.params).toEqual({ seconds: 30 });
  });

  it("uses the standard format for unknown paths and malformed JSON", async () => {
    const app = service();
    app.post("/echo", (request) => request.body);
    const missing = await app.inject("/nope");
    expect(ErrorResponse.parse(missing.json()).error.code).toBe("not_found");
    const malformed = await app.inject({
      method: "POST",
      url: "/echo",
      headers: { "content-type": "application/json" },
      payload: "{",
    });
    expect(ErrorResponse.parse(malformed.json()).error.code).toBe("invalid_request");
  });
});

describe("loadConfig", () => {
  it("names invalid settings without showing their values", () => {
    const env = { PORT: "3000", DATABASE_URL: "hunter2", REDIS_URL: "redis://localhost" };
    expect(() => loadConfig(dataConfig, env)).toThrow(
      /^Missing or invalid settings: DATABASE_URL$/,
    );
  });
});
