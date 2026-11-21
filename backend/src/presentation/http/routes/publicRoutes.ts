import type { FastifyInstance } from "fastify";
import type { PublicSystemController } from "../controllers/PublicSystemController.js";

export function registerPublicRoutes(
  app: FastifyInstance,
  controller: PublicSystemController
): void {
  app.get(
    "/v1/public/health",
    {
      schema: {
        tags: ["Público"],
        summary: "Verifica saúde da API, PostgreSQL e Redis",
        querystring: {
          type: "object",
          properties: {
            strict: { type: "string", enum: ["1"] },
          },
        },
      },
    },
    controller.getHealth
  );

  app.get(
    "/v1/public/status",
    {
      schema: {
        tags: ["Público"],
        summary: "Telemetria pública e feature flags do GTA6Maps",
      },
    },
    controller.getStatus
  );

  app.get(
    "/v1/public/config",
    {
      schema: {
        tags: ["Público"],
        summary: "Configuração consolidada (app, mapa, tema, regiões, categorias e provedores de vídeo)",
      },
    },
    controller.getConfig
  );

  app.get(
    "/v1/public/enums",
    {
      schema: {
        tags: ["Público"],
        summary: "ENUMs canônicos públicos do domínio GTA6Maps",
      },
    },
    controller.getEnums
  );

  app.get(
    "/v1/public/assets",
    {
      schema: {
        tags: ["Público"],
        summary: "Catálogo dinâmico de sprites, logos e ícones configurados",
      },
    },
    controller.getAssets
  );
}
