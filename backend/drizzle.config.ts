import "dotenv/config";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  out: "./drizzle",
  schema: "./src/infrastructure/database/schema.ts",
  dialect: "postgresql",
  dbCredentials: {
    url:
      process.env.DATABASE_URL ??
      "postgresql://gta6maps:gta6maps_dev@127.0.0.1:5434/gta6maps_db",
  },
  strict: true,
  verbose: true,
});
