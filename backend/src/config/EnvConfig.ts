import "dotenv/config";
import path from "node:path";
import { z } from "zod";

const booleanFlag = (defaultValue: boolean) =>
  z.preprocess((val) => {
    if (val === undefined || val === null || val === "") return defaultValue;
    if (typeof val === "boolean") return val;
    const normalized = String(val).trim().toLowerCase();
    return normalized === "true" || normalized === "1" || normalized === "yes";
  }, z.boolean());

const DEV_DEFAULT_JWT_SECRET =
  "gta6maps_dev_secret_change_in_production_32chars_min";
const DEV_DEFAULT_DATABASE_URL =
  "postgresql://gta6maps:gta6maps_dev@127.0.0.1:5434/gta6maps_db";
const DEV_DEFAULT_REDIS_URL = "redis://:gta6maps_redis_dev@127.0.0.1:6381";

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    HOST: z.string().default("0.0.0.0"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    APP_VERSION: z.string().default("1.0.0"),
    AUTO_MIGRATE: booleanFlag(true),
    PRUNE_REMOVED_SEEDS: booleanFlag(false),
    ENABLE_SWAGGER: booleanFlag(false),
    TRUST_PROXY: z.string().default("1"),
    OWNER_USERNAMES: z.string().default(""),
    CONFIG_DIR: z.string().default(path.resolve(process.cwd(), "../config")),
    CORS_ORIGIN: z.string().default("http://localhost:3400"),
    DATABASE_URL: z.string().min(1).default(DEV_DEFAULT_DATABASE_URL),
    REDIS_URL: z.string().min(1).default(DEV_DEFAULT_REDIS_URL),
    JWT_SECRET: z.string().min(16).default(DEV_DEFAULT_JWT_SECRET),
    JWT_EXPIRES_HOURS_DEFAULT: z.coerce.number().int().positive().default(24),
    JWT_EXPIRES_HOURS_FAST: z.coerce.number().int().positive().default(24 * 30),
    TURNSTILE_SECRET_KEY: z.string().default(""),
    INDEXNOW_KEY: z.string().default(""),
    MAIL_PROVIDER: z.enum(["smtp", "resend", "noop"]).default("smtp"),
    SMTP_HOST: z.string().default(""),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(465),
    SMTP_SECURE: booleanFlag(true),
    SMTP_USER: z.string().default(""),
    SMTP_PASS: z.string().default(""),
    SMTP_POOL: booleanFlag(true),
    SMTP_CONNECTION_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
    RESEND_API_KEY: z.string().default(""),
    MAIL_FROM: z.string().default("VC Guide <noreply@vcguide.com.br>"),
    MAIL_CONTACT_TO: z.string().default("contato@vcguide.com.br"),
    MAIL_COMMERCIAL_TO: z.string().default("comercial@vcguide.com.br"),
    MAIL_PRIVACY_TO: z.string().default("privacidade@vcguide.com.br"),
    MAIL_DMCA_TO: z.string().default("dmca@vcguide.com.br"),
    STALWART_JMAP_URL: z.string().default(""),
    STALWART_ADMIN_USER: z.string().default(""),
    STALWART_ADMIN_PASS: z.string().default(""),
    STALWART_SYNC_INTERVAL_MS: z.coerce
      .number()
      .int()
      .min(30_000)
      .max(3_600_000)
      .default(300_000),
  })
  .superRefine((val, ctx) => {
    if (val.NODE_ENV === "production") {
      if (val.JWT_SECRET === DEV_DEFAULT_JWT_SECRET || val.JWT_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["JWT_SECRET"],
          message:
            "Production requires a unique JWT_SECRET with at least 32 characters.",
        });
      }
      if (
        val.DATABASE_URL === DEV_DEFAULT_DATABASE_URL ||
        val.DATABASE_URL.includes("gta6maps_dev")
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["DATABASE_URL"],
          message:
            "Production requires a non-default DATABASE_URL credential.",
        });
      }
      if (
        val.REDIS_URL === DEV_DEFAULT_REDIS_URL ||
        val.REDIS_URL.includes("gta6maps_redis_dev")
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["REDIS_URL"],
          message:
            "Production requires a non-default REDIS_URL credential.",
        });
      }
    }
  });

export type EnvValues = z.infer<typeof EnvSchema>;

/**
 * Validated runtime environment configuration wrapper.
 */
export class EnvConfig {
  public readonly values: EnvValues;

  constructor(source: NodeJS.ProcessEnv = process.env) {
    const normalized: NodeJS.ProcessEnv = {
      ...source,
      AUTO_MIGRATE:
        source.AUTO_MIGRATE ?? (source.NODE_ENV === "test" ? "false" : "true"),
      ENABLE_SWAGGER:
        source.ENABLE_SWAGGER ?? (source.NODE_ENV === "production" ? "false" : "true"),
    };
    this.values = EnvSchema.parse(normalized);
  }

  public get ownerUsernames(): string[] {
    return this.values.OWNER_USERNAMES.split(",")
      .map((s) => s.trim().replace(/^@+/, "").toLowerCase())
      .filter(Boolean);
  }

  public get corsOrigins(): string[] {
    return this.values.CORS_ORIGIN.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean);
  }

  public get trustProxy():
    | boolean
    | string
    | string[]
    | ((address: string, hop: number) => boolean) {
    const raw = this.values.TRUST_PROXY.trim();
    if (!raw || raw.toLowerCase() === "false") return false;
    if (raw.toLowerCase() === "true") return true;
    const hops = Number(raw);
    if (Number.isInteger(hops) && hops >= 0) {
      return (_address: string, hop: number) => hop <= hops;
    }
    if (raw.includes(",")) {
      return raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }
    return raw;
  }
}
