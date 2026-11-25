import type { FastifyInstance } from "fastify";
import type { AuthController } from "../controllers/AuthController.js";
import type { CheatController } from "../controllers/CheatController.js";
import type { CommunityController } from "../controllers/CommunityController.js";
import type { PublicMapController } from "../controllers/PublicMapController.js";
import type { PublicSystemController } from "../controllers/PublicSystemController.js";
import type { TelemetryController } from "../controllers/TelemetryController.js";

export function registerPublicRoutes(
  app: FastifyInstance,
  systemController: PublicSystemController,
  authController: AuthController,
  mapController: PublicMapController,
  cheatController?: CheatController,
  communityController?: CommunityController,
  telemetryController?: TelemetryController
): void {
  app.get<{ Querystring: { strict?: string } }>(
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
    systemController.getHealth
  );

  app.get(
    "/v1/public/status",
    {
      schema: {
        tags: ["Público"],
        summary: "Telemetria pública, idiomas suportados e feature flags",
      },
    },
    systemController.getStatus
  );

  app.get(
    "/v1/public/config",
    {
      schema: {
        tags: ["Público"],
        summary: "Configuração JSON consolidada (app, mapa, tema, regiões, categorias, vídeos)",
      },
    },
    systemController.getConfig
  );

  app.get(
    "/v1/public/enums",
    {
      schema: {
        tags: ["Público"],
        summary: "ENUMs canônicos públicos do domínio GTA6Maps",
      },
    },
    systemController.getEnums
  );

  app.get(
    "/v1/public/assets",
    {
      schema: {
        tags: ["Público"],
        summary: "Catálogo dinâmico de sprites, logos e ícones configurados",
      },
    },
    systemController.getAssets
  );

  app.get(
    "/v1/public/translations",
    {
      schema: {
        tags: ["Público"],
        summary: "Lista os idiomas JSON disponíveis no servidor",
      },
    },
    systemController.listTranslations
  );

  app.get<{ Params: { lang: string } }>(
    "/v1/public/translations/:lang",
    {
      schema: {
        tags: ["Público"],
        summary: "Retorna o dicionário JSON de traduções para o idioma solicitado",
      },
    },
    systemController.getTranslationDictionary
  );

  app.post(
    "/v1/public/auth/register",
    {
      schema: {
        tags: ["Autenticação"],
        summary: "Cadastra nova conta com ID numérico, @usuário único e e-mail obrigatório",
      },
    },
    authController.register
  );

  app.post(
    "/v1/public/auth/login",
    {
      schema: {
        tags: ["Autenticação"],
        summary: "Autentica por @usuário ou e-mail e abre sessão em PostgreSQL + Redis",
      },
    },
    authController.login
  );

  app.get(
    "/v1/public/pins",
    {
      schema: {
        tags: ["Mapa Público"],
        summary: "Lista todos os pinos publicados de Leonida em GeoJSON (cache Redis)",
        querystring: {
          type: "object",
          properties: {
            category: { type: "string" },
            region: { type: "string" },
            q: { type: "string" },
            bbox: { type: "string" },
            page: { type: "integer", minimum: 1 },
            limit: { type: "integer", minimum: 1, maximum: 200 },
          },
        },
      },
    },
    mapController.listPins
  );

  app.get<{ Params: { slug: string } }>(
    "/v1/public/pins/:slug",
    {
      schema: {
        tags: ["Mapa Público"],
        summary: "Retorna detalhes completos de um pino + vídeos guias aprovados",
      },
    },
    mapController.getPinBySlug
  );

  app.get(
    "/v1/public/catalog/summary",
    {
      schema: {
        tags: ["Mapa Público"],
        summary: "Contagem ao vivo de pinos publicados por categoria e região",
      },
    },
    mapController.getCatalogSummary
  );

  app.post(
    "/v1/public/routes/optimize",
    {
      config: { rateLimit: { max: 30, timeWindow: 60_000 } },
      schema: {
        tags: ["Mapa Público"],
        summary:
          "Calcula a menor rota 2-opt pelas vias de Leonida para coletar itens pendentes no mapa",
      },
    },
    mapController.optimizeRoute
  );

  app.post(
    "/v1/public/routes/plan",
    {
      config: { rateLimit: { max: 30, timeWindow: 60_000 } },
      schema: {
        tags: ["Mapa Público"],
        summary:
          "Traça rota GPS pelas ruas de Leonida (A* + 2-opt opcional) com sugestões de locais próximos ao trajeto",
      },
    },
    mapController.planStreetRoute
  );

  if (cheatController) {
    app.get(
      "/v1/public/cheats",
      {
        schema: {
          tags: ["Códigos de Trapaça"],
          summary:
            "Lista códigos de trapaça de GTA 6 (PS5, Xbox, PC e Celular) com filtro por categoria e busca",
          querystring: {
            type: "object",
            properties: {
              category: { type: "string" },
              q: { type: "string" },
            },
          },
        },
      },
      cheatController.listCheats
    );
  }

  if (communityController) {
    app.get<{ Params: { username: string } }>(
      "/v1/public/users/:username",
      {
        schema: {
          tags: ["Perfis Públicos"],
          summary:
            "Retorna o perfil público de um usuário (@username), progresso e contribuições aprovadas",
        },
      },
      communityController.getPublicProfile
    );

    app.get<{ Params: { slug: string } }>(
      "/v1/public/pins/:slug/tips",
      {
        schema: {
          tags: ["Comunidade"],
          summary: "Lista dicas da comunidade ordenadas por votos úteis para um pino",
        },
      },
      communityController.listPinTips
    );
  }

  if (telemetryController) {
    app.post(
      "/v1/public/telemetry/events",
      {
        config: { rateLimit: { max: 60, timeWindow: 60_000 } },
        schema: {
          tags: ["Observabilidade"],
          summary:
            "Ingere lote de eventos de uso, rotas, buscas e erros do cliente para análise no Grafana",
        },
      },
      telemetryController.ingestEvents
    );
  }
}
