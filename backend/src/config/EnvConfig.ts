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

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  APP_VERSION: z.string().default("1.0.0"),
  AUTO_MIGRATE: booleanFlag(true),
  CONFIG_DIR: z.string().default(path.resolve(process.cwd(), "../config")),
  CORS_ORIGIN: z.string().default("http://localhost:3400,http://198.89.99.42:3400"),
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgresql://gta6maps:gta6maps_dev@127.0.0.1:5434/gta6maps_db"),
  REDIS_URL: z.string().min(1).default("redis://:gta6maps_redis_dev@127.0.0.1:6381"),
  JWT_SECRET: z
    .string()
    .min(16)
    .default("gta6maps_dev_secret_change_in_production_32chars_min"),
  JWT_EXPIRES_HOURS_DEFAULT: z.coerce.number().int().positive().default(24),
  JWT_EXPIRES_HOURS_FAST: z.coerce.number().int().positive().default(24 * 30),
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
      JWT_SECRET: source.JWT_SECRET ?? source.BETTER_AUTH_SECRET,
      AUTO_MIGRATE:
        source.AUTO_MIGRATE ?? (source.NODE_ENV === "test" ? "false" : "true"),
    };
    this.values = EnvSchema.parse(normalized);
  }

  public get corsOrigins(): string[] {
    return this.values.CORS_ORIGIN.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean);
  }
}
