import { z } from "zod";

export const ServiceName = z.enum(["identity", "rooms", "assets", "game"]);
export type ServiceName = z.infer<typeof ServiceName>;

/** GET /api/v1/status */
export const StatusResponse = z.strictObject({
  status: z.enum(["ok", "degraded"]),
  services: z.array(z.strictObject({ name: ServiceName, status: z.enum(["up", "down"]) })),
});
export type StatusResponse = z.infer<typeof StatusResponse>;
