import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32, "Generate one with: openssl rand -base64 32"),
  BETTER_AUTH_URL: z.url().default("http://localhost:3000"),
  PORT: z.coerce.number().int().default(3000),
  /** Browser origins allowed to call the API with cookies, comma separated. */
  CORS_ORIGINS: z
    .string()
    .default("http://localhost:5173")
    .transform((value) => value.split(",").map((origin) => origin.trim())),
  /** Connections one server process may hold; keep it small where many instances run. */
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),
  /** Off where a deploy step migrates once, so parallel cold starts do not race. */
  MIGRATE_ON_START: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),
  /** Email of the shared demo account. It can sign in, read, like and follow, nothing else. */
  DEMO_EMAIL: z
    .email()
    // Stored emails are lower case; a capital here would switch the guard off without a word.
    .transform((email) => email.toLowerCase())
    .optional(),
  /** Lets the demo seeding script write to the demo account: sent as x-seed-token. */
  SEED_TOKEN: z.string().min(24).optional(),
  /** New accounts allowed per day, for a public deployment nobody moderates. */
  SIGNUP_DAILY_CAP: z.coerce.number().int().min(0).optional(),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  /** Header the proxy in front of the API sets to the caller's address, e.g. cloudfront-viewer-address. */
  CLIENT_IP_HEADER: z.string().min(1).optional(),
  /** When set, only requests carrying it in x-origin-secret are served (the CDN adds it). */
  ORIGIN_SECRET: z.string().min(24).optional(),
});

export type Env = z.infer<typeof schema>;

/** Fails at startup with a readable list instead of crashing on the first request. */
export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const result = schema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
