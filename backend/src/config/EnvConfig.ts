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

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    HOST: z.string().default("0.0.0.0"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    APP_VERSION: z.string().default("1.0.0"),
    AUTO_MIGRATE: booleanFlag(true),
    PRUNE_REMOVED_SEEDS: booleanFlag(false),
    ENABLE_SWAGGER: booleanFlag(false),
    OWNER_USERNAMES: z.string().default(""),
    CONFIG_DIR: z.string().default(path.resolve(process.cwd(), "../config")),
    CORS_ORIGIN: z.string().default("http://localhost:3400"),
    DATABASE_URL: z
      .string()
      .min(1)
      .default("postgresql://gta6maps:gta6maps_dev@127.0.0.1:5434/gta6maps_db"),
    REDIS_URL: z.string().min(1).default("redis://:gta6maps_redis_dev@127.0.0.1:6381"),
    JWT_SECRET: z.string().min(16).default(DEV_DEFAULT_JWT_SECRET),
    JWT_EXPIRES_HOURS_DEFAULT: z.coerce.number().int().positive().default(24),
    JWT_EXPIRES_HOURS_FAST: z.coerce.number().int().positive().default(24 * 30),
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
}
