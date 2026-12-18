import { z } from "zod";

/** Every code needs an `error.<code>` text in the localization files (LANG-4). */
export const ErrorCode = z.enum(["internal", "invalid_request", "not_found", "rate_limited"]);
export type ErrorCode = z.infer<typeof ErrorCode>;

export const ErrorResponse = z.strictObject({
  error: z.strictObject({
    code: ErrorCode,
    params: z.record(z.string(), z.union([z.string(), z.number()])),
  }),
});
export type ErrorResponse = z.infer<typeof ErrorResponse>;
