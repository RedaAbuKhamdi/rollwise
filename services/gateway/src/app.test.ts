import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { StatusResponse } from "@rollwise/contracts";
import { createService } from "@rollwise/service-kit";
import { afterEach, describe, expect, it } from "vitest";
import { createGateway } from "./app.ts";

const cleanup: (() => unknown)[] = [];
afterEach(async () => {
  for (const step of cleanup.splice(0)) await step();
});

async function fakeService() {
  const app = createService({ name: "fake", logLevel: "silent" });
  cleanup.push(() => app.close());
  return app.listen({ host: "127.0.0.1", port: 0 });
}

async function gateway(game: string, webRoot?: string) {
  const url = await fakeService();
  const services = { identity: url, rooms: url, assets: url, game };
  const app = await createGateway({ logLevel: "silent", services, webRoot });
  cleanup.push(() => app.close());
  return app;
}

describe("gateway", () => {
  it("reports that all services are up", async () => {
    const app = await gateway(await fakeService());
    const response = await app.inject("/api/v1/status");
    expect(StatusResponse.parse(response.json()).status).toBe("ok");
  });

  it("keeps working when one service is down", async () => {
    const app = await gateway("http://127.0.0.1:1");
    const body = StatusResponse.parse((await app.inject("/api/v1/status")).json());
    expect(body.status).toBe("degraded");
    expect(body.services.filter((s) => s.status === "down")).toEqual([
      { name: "game", status: "down" },
    ]);
  });

  it("serves the front end with a strict content policy", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "rollwise-"));
    cleanup.push(() => {
      rmSync(root, { recursive: true });
    });
    writeFileSync(path.join(root, "index.html"), "<!doctype html>");
    const app = await gateway("http://127.0.0.1:1", root);
    const page = await app.inject("/");
    expect(page.statusCode).toBe(200);
    expect(page.headers["content-security-policy"]).toContain("default-src 'none'");
    expect(page.headers["content-security-policy"]).not.toContain("unsafe");
    expect((await app.inject("/../package.json")).statusCode).toBe(404);
  });
});
