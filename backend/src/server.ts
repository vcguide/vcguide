import { EnvConfig } from "./config/EnvConfig.js";
import { FastifyAppBuilder } from "./app.js";

async function bootstrap(): Promise<void> {
  const env = new EnvConfig();
  const builder = new FastifyAppBuilder({ env });
  const {
    app,
    database,
    cache,
    initializeDatabase,
    markExpiredSessions,
    pruneExpiredTelemetry,
    pruneExpiredVerificationCodes,
    syncStalwartMetrics,
  } = await builder.build();

  if (env.values.AUTO_MIGRATE) {
    app.log.info(
      "Executando inicializacao automatica do PostgreSQL (schema + seed JSON)..."
    );
    await initializeDatabase();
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
      app.log.warn(
        { err: error },
        "Falha nao-bloqueante na limpeza de telemetria."
      );
    }
  };
  const runSessionExpiration = async () => {
    try {
      const [expiredCount, prunedCodesCount] = await Promise.all([
        markExpiredSessions(),
        pruneExpiredVerificationCodes(),
      ]);
      if (expiredCount > 0 || prunedCodesCount > 0) {
        app.log.info(
          { expiredCount, prunedCodesCount },
          "Sessoes expiradas e codigos OTP vencidos limpos automaticamente no PostgreSQL."
        );
      }
    } catch (error) {
      app.log.warn(
        { err: error },
        "Falha nao-bloqueante ao expirar sessoes ou limpar codigos OTP vencidos."
      );
    }
  };

  const initialPruneTimer = setTimeout(() => void runPruning(), 60_000);
  initialPruneTimer.unref();
  const dailyPruneTimer = setInterval(
    () => void runPruning(),
    24 * 60 * 60 * 1000
  );
  dailyPruneTimer.unref();

  const initialSessionExpireTimer = setTimeout(
    () => void runSessionExpiration(),
    30_000
  );
  initialSessionExpireTimer.unref();
  const hourlySessionExpireTimer = setInterval(
    () => void runSessionExpiration(),
    60 * 60 * 1000
  );
  hourlySessionExpireTimer.unref();

  let loggedFirstStalwartSync = false;
  const runStalwartSync = async () => {
    try {
      const result = await syncStalwartMetrics();
      if (!result.configured) return;
      if (!loggedFirstStalwartSync || result.errors.length > 0) {
        loggedFirstStalwartSync = true;
        if (result.errors.length > 0) {
          app.log.warn(
            {
              accountsSynced: result.accountsSynced,
              messagesSynced: result.messagesSynced,
              errors: result.errors,
            },
            "Sincronizacao parcial de metricas do Stalwart JMAP concluida com avisos."
          );
        } else {
          app.log.info(
            {
              accountsSynced: result.accountsSynced,
              messagesSynced: result.messagesSynced,
            },
            "Metricas de caixas e e-mails do Stalwart sincronizadas com sucesso."
          );
        }
      }
    } catch (error) {
      app.log.warn(
        { err: error },
        "Falha nao-bloqueante na sincronizacao de metricas do Stalwart."
      );
    }
  };

  const initialStalwartSyncTimer = setTimeout(
    () => void runStalwartSync(),
    45_000
  );
  initialStalwartSyncTimer.unref();
  const stalwartSyncInterval = setInterval(
    () => void runStalwartSync(),
    env.values.STALWART_SYNC_INTERVAL_MS
  );
  stalwartSyncInterval.unref();

  const shutdown = async (signal: string) => {
    clearTimeout(initialPruneTimer);
    clearInterval(dailyPruneTimer);
    clearTimeout(initialSessionExpireTimer);
    clearInterval(hourlySessionExpireTimer);
    clearTimeout(initialStalwartSyncTimer);
    clearInterval(stalwartSyncInterval);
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
  console.error("Falha fatal ao inicializar vcguide-backend:", error);
  process.exit(1);
});
