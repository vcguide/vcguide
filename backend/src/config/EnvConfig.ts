import "dotenv/config";
import path from "node:path";
import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  CONFIG_DIR: z.string().default(path.resolve(process.cwd(), "../config")),
  CORS_ORIGIN: z.string().default("http://localhost:3400"),
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgresql://gta6maps:gta6maps_dev@127.0.0.1:5434/gta6maps_db"),
  REDIS_URL: z.string().min(1).default("redis://:gta6maps_redis_dev@127.0.0.1:6381"),
  BETTER_AUTH_SECRET: z
    .string()
    .min(16)
    .default("gta6maps_dev_secret_change_in_production_32chars_min"),
  BETTER_AUTH_URL: z.string().default("http://localhost:3401"),
});

export type EnvValues = z.infer<typeof EnvSchema>;

/**
 * Validated runtime environment configuration wrapper.
 */
export class EnvConfig {
  public readonly values: EnvValues;

  constructor(source: NodeJS.ProcessEnv = process.env) {
    this.values = EnvSchema.parse(source);
  }

  public get corsOrigins(): string[] {
    return this.values.CORS_ORIGIN.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean);
  }
}
