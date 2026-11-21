import { EnvConfig } from "./config/EnvConfig.js";
import { FastifyAppBuilder } from "./app.js";

async function bootstrap(): Promise<void> {
  const env = new EnvConfig();
  const builder = new FastifyAppBuilder({ env });
  const { app, database, cache } = await builder.build();

  const shutdown = async (signal: string) => {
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
