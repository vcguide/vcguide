import { EnvConfig } from "./config/EnvConfig.js";
import { FastifyAppBuilder } from "./app.js";

async function bootstrap(): Promise<void> {
  const env = new EnvConfig();
  const builder = new FastifyAppBuilder({ env });
  const { app, database, cache, initializeDatabase, pruneExpiredTelemetry } =
    await builder.build();

  if (env.values.AUTO_MIGRATE) {
    app.log.info("Executando inicializacao automatica do PostgreSQL (schema + seed JSON)...");
    await initializeDatabase();
    await Promise.allSettled([
      cache.deleteByPrefix("pins:"),
      cache.deleteByPrefix("catalog:"),
      cache.deleteByPrefix("cheats:"),
    ]);
    app.log.info("PostgreSQL inicializado e cache público sincronizado com sucesso.");
  }

  const runPruning = async () => {
    try {
      const result = await pruneExpiredTelemetry();
      if (result.deletedAnalytics > 0 || result.deletedApiLogs > 0) {
        app.log.info(
          result,
          "Limpeza automatica de retencao de telemetria executada."
        );
      }
    } catch (error) {
      app.log.warn({ err: error }, "Falha nao-bloqueante na limpeza de telemetria.");
    }
  };
  const initialPruneTimer = setTimeout(() => void runPruning(), 60_000);
  initialPruneTimer.unref();
  const dailyPruneTimer = setInterval(
    () => void runPruning(),
    24 * 60 * 60 * 1000
  );
  dailyPruneTimer.unref();

  const shutdown = async (signal: string) => {
    clearTimeout(initialPruneTimer);
    clearInterval(dailyPruneTimer);
    app.log.info(`Recebido ${signal}, encerrando servidor com segurança...`);
    await app.close();
    await Promise.allSettled([database.close(), cache.close()]);
    process.exit(0);
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));

  await app.listen({
    host: env.values.HOST,
    port: env.values.PORT,
  });
}

bootstrap().catch((error) => {
  console.error("Falha fatal ao inicializar gta6maps-backend:", error);
  process.exit(1);
});
