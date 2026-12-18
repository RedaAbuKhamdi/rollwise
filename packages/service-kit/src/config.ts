import { z } from "zod";

export const baseConfig = z.object({
  HOST: z.string().default("127.0.0.1"),
  PORT: z.coerce.number().int().min(0).max(65535),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error", "silent"]).default("info"),
});

export const dataConfig = baseConfig.extend({
  DATABASE_URL: z.url({ protocol: /^postgres$/ }),
  REDIS_URL: z.url({ protocol: /^redis$/ }),
});

/** Reads settings from the environment. Errors name the setting, never its value (SEC-16). */
export function loadConfig<Schema extends z.ZodType>(
  schema: Schema,
  env: NodeJS.ProcessEnv = process.env,
): z.infer<Schema> {
  const result = schema.safeParse(env);
  if (result.success) return result.data;
  const names = [...new Set(result.error.issues.map((issue) => issue.path.join(".")))];
  throw new Error(`Missing or invalid settings: ${names.join(", ")}`);
}
