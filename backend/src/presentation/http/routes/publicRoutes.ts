import type { FastifyInstance } from "fastify";
import type { AppConfig } from "../../../config/ConfigSchemas.js";
import type { AuthController } from "../controllers/AuthController.js";
import {
  AccountRecoveryConfirmBodySchema,
  AccountRecoveryRequestBodySchema,
  ForgotPasswordBodySchema,
  LoginBodySchema,
  RegisterBodySchema,
  ResendVerificationBodySchema,
  ResetPasswordBodySchema,
  VerifyEmailBodySchema,
} from "../controllers/AuthController.js";
import {
  CheatSlugParamSchema,
  CheatsQuerySchema,
  type CheatController,
} from "../controllers/CheatController.js";
import {
  ContactBodySchema,
  type ContactController,
} from "../controllers/ContactController.js";
import {
  type EasterEggController,
  EasterEggPinSlugParamSchema,
  EasterEggSlugParamSchema,
  EasterEggsQuerySchema,
} from "../controllers/EasterEggController.js";
import {
  ApprovedStoreItemsQuerySchema,
  type FashionController,
  OutfitSlugParamSchema,
  OutfitsQuerySchema,
  StoreItemsQuerySchema,
  StorePinSlugParamSchema,
} from "../controllers/FashionController.js";
import {
  VehiclePinSlugParamSchema,
  VehicleSlugParamSchema,
  VehiclesQuerySchema,
  type VehicleController,
} from "../controllers/VehicleController.js";
import {
  PinTipController,
  PinTipsQuerySchema,
  TipPinSlugParamSchema,
} from "../controllers/PinTipController.js";
import {
  NeighborhoodSlugParamSchema,
  OptimizeRouteBodySchema,
  PinSlugParamSchema,
  PinsQuerySchema,
  PlanStreetRouteBodySchema,
  type PublicMapController,
} from "../controllers/PublicMapController.js";
import {
  type ProgressController,
  ShareSlugParamSchema,
} from "../controllers/ProgressController.js";
import {
  PublicProfileController,
  PublicUsernameParamSchema,
} from "../controllers/PublicProfileController.js";
import {
  type PublicSystemController,
  TranslationLangParamSchema,
} from "../controllers/PublicSystemController.js";
import {
  IngestTelemetryBodySchema,
  type TelemetryController,
} from "../controllers/TelemetryController.js";
import {
  apiEnvelopeSchema,
  errorResponses,
  zodToOpenApi,
} from "../helpers/openapiSchema.js";
import type { AuthGuard } from "../middlewares/AuthGuard.js";

export interface PublicRouteControllers {
  authGuard: AuthGuard;
  systemController: PublicSystemController;
  authController: AuthController;
  mapController: PublicMapController;
  cheatController: CheatController;
  fashionController: FashionController;
  vehicleController: VehicleController;
  easterEggController: EasterEggController;
  pinTipController: PinTipController;
  publicProfileController: PublicProfileController;
  telemetryController: TelemetryController;
  progressController?: ProgressController;
  contactController?: ContactController;
  rateLimits?: AppConfig["rateLimits"];
}

export function registerPublicRoutes(
  app: FastifyInstance,
  controllers: PublicRouteControllers
): void {
  const {
    authGuard,
    systemController,
    authController,
    mapController,
    cheatController,
    fashionController,
    vehicleController,
    easterEggController,
    pinTipController,
    publicProfileController,
    telemetryController,
    progressController,
    contactController,
    rateLimits,
  } = controllers;

  const routePlanRateMax = rateLimits?.routePlanMaxRequests ?? 30;
  const routePlanRateWindowMs = (rateLimits?.routePlanWindowSeconds ?? 60) * 1000;
  const telemetryRateMax = rateLimits?.telemetryMaxRequests ?? 60;
  const telemetryRateWindowMs = (rateLimits?.telemetryWindowSeconds ?? 60) * 1000;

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
        response: {
          200: { type: "object", additionalProperties: true },
          503: { type: "object", additionalProperties: true },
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
        response: { 200: { type: "object", additionalProperties: true } },
      },
    },
    systemController.getStatus
  );

  app.get(
    "/v1/public/config",
    {
      schema: {
        tags: ["Público"],
        summary:
          "Configuração JSON consolidada (app, mapa, tema, regiões, categorias, vídeos)",
        response: { 200: { type: "object", additionalProperties: true } },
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
        response: { 200: { type: "object", additionalProperties: true } },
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
        response: { 200: { type: "object", additionalProperties: true } },
      },
    },
    systemController.getAssets
  );

  app.get(
    "/v1/public/categories",
    {
      schema: {
        tags: ["Público"],
        summary: "Lista categorias configuradas ordenadas por sortOrder",
        response: { 200: { type: "object", additionalProperties: true } },
      },
    },
    systemController.getCategories
  );

  app.get(
    "/v1/public/regions",
    {
      schema: {
        tags: ["Público"],
        summary: "Lista regiões de Leonida configuradas ordenadas por sortOrder",
        response: { 200: { type: "object", additionalProperties: true } },
      },
    },
    systemController.getRegions
  );

  app.get(
    "/v1/public/translations",
    {
      schema: {
        tags: ["Público"],
        summary: "Lista os idiomas JSON disponíveis no servidor",
        response: { 200: { type: "object", additionalProperties: true } },
      },
    },
    systemController.listTranslations
  );

  app.get<{ Params: { lang: string } }>(
    "/v1/public/translations/:lang",
    {
      schema: {
        tags: ["Público"],
        summary:
          "Retorna o dicionário JSON de traduções para o idioma solicitado",
        params: zodToOpenApi(TranslationLangParamSchema),
        response: {
          200: { type: "object", additionalProperties: true },
          ...errorResponses(400),
        },
      },
    },
    systemController.getTranslationDictionary
  );

  app.get(
    "/v1/public/auth/csrf",
    {
      schema: {
        tags: ["Autenticação"],
        summary: "Emite cookie anti-CSRF Double-Submit para clientes browser",
        response: {
          200: apiEnvelopeSchema("Token anti-CSRF emitido"),
        },
      },
    },
    authController.getCsrf
  );

  app.post(
    "/v1/public/auth/register",
    {
      schema: {
        tags: ["Autenticação"],
        summary:
          "Cadastra nova conta com ID numérico, @usuário único e e-mail obrigatório",
        body: zodToOpenApi(RegisterBodySchema),
        response: {
          201: apiEnvelopeSchema("Conta criada com sucesso"),
          ...errorResponses(400, 409, 429),
        },
      },
    },
    authController.register
  );

  app.post(
    "/v1/public/auth/login",
    {
      schema: {
        tags: ["Autenticação"],
        summary:
          "Autentica por @usuário ou e-mail e abre sessão em PostgreSQL + Redis",
        body: zodToOpenApi(LoginBodySchema),
        response: {
          200: apiEnvelopeSchema("Sessão autenticada iniciada"),
          ...errorResponses(400, 401, 403, 429),
        },
      },
    },
    authController.login
  );

  app.post(
    "/v1/public/auth/verify-email",
    {
      schema: {
        tags: ["Autenticação"],
        summary:
          "Confirma e-mail com código de 6 dígitos, ativa a conta, envia boas-vindas e abre sessão",
        body: zodToOpenApi(VerifyEmailBodySchema),
        response: {
          200: apiEnvelopeSchema("E-mail confirmado e sessão iniciada"),
          ...errorResponses(400, 403, 409, 429),
        },
      },
    },
    authController.verifyEmail
  );

  app.post(
    "/v1/public/auth/resend-verification",
    {
      schema: {
        tags: ["Autenticação"],
        summary:
          "Reenvia código de confirmação de 6 dígitos (cooldown 60s + rate limit)",
        body: zodToOpenApi(ResendVerificationBodySchema),
        response: {
          200: apiEnvelopeSchema("Solicitação de reenvio processada"),
          ...errorResponses(400, 429, 503),
        },
      },
    },
    authController.resendVerification
  );

  app.post(
    "/v1/public/auth/forgot-password",
    {
      schema: {
        tags: ["Autenticação"],
        summary:
          "Envia código de 6 dígitos para redefinição de senha (cooldown 60s + anti-enumeração)",
        body: zodToOpenApi(ForgotPasswordBodySchema),
        response: {
          200: apiEnvelopeSchema("Solicitação de redefinição processada"),
          ...errorResponses(400, 429, 503),
        },
      },
    },
    authController.forgotPassword
  );

  app.post(
    "/v1/public/auth/reset-password",
    {
      schema: {
        tags: ["Autenticação"],
        summary:
          "Valida código de 6 dígitos, redefine senha e revoga todas as sessões anteriores",
        body: zodToOpenApi(ResetPasswordBodySchema),
        response: {
          200: apiEnvelopeSchema("Senha redefinida com sucesso"),
          ...errorResponses(400, 403, 429),
        },
      },
    },
    authController.resetPassword
  );

  app.post(
    "/v1/public/auth/recover-account/request",
    {
      schema: {
        tags: ["Autenticação"],
        summary:
          "Envia código de recuperação com lembrete do @usuário para o e-mail cadastrado",
        body: zodToOpenApi(AccountRecoveryRequestBodySchema),
        response: {
          200: apiEnvelopeSchema("Solicitação de recuperação processada"),
          ...errorResponses(400, 429, 503),
        },
      },
    },
    authController.requestAccountRecovery
  );

  app.post(
    "/v1/public/auth/recover-account/confirm",
    {
      schema: {
        tags: ["Autenticação"],
        summary:
          "Confirma recuperação de conta com código de 6 dígitos, revoga sessões antigas e abre nova sessão",
        body: zodToOpenApi(AccountRecoveryConfirmBodySchema),
        response: {
          200: apiEnvelopeSchema("Conta recuperada e sessão iniciada"),
          ...errorResponses(400, 403, 429),
        },
      },
    },
    authController.confirmAccountRecovery
  );

  app.get(
    "/v1/public/pins",
    {
      schema: {
        tags: ["Mapa Público"],
        summary:
          "Lista pinos publicados de Leonida em GeoJSON (cache L1 + Redis, paginação opcional)",
        querystring: zodToOpenApi(PinsQuerySchema),
        response: {
          200: apiEnvelopeSchema("Coleção GeoJSON de pinos"),
          ...errorResponses(400),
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
        summary:
          "Retorna detalhes completos de um pino + vídeos guias aprovados",
        params: zodToOpenApi(PinSlugParamSchema),
        response: {
          200: apiEnvelopeSchema("Detalhes do pino"),
          ...errorResponses(400, 404),
        },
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
        response: { 200: apiEnvelopeSchema("Resumo do catálogo") },
      },
    },
    mapController.getCatalogSummary
  );

  app.get(
    "/v1/public/neighborhoods",
    {
      schema: {
        tags: ["Mapa Público"],
        summary:
          "Retorna polígonos GeoJSON de bairros e condados com total de marcadores",
        response: { 200: apiEnvelopeSchema("Coleção GeoJSON de bairros") },
      },
    },
    mapController.listNeighborhoods
  );

  app.get<{ Params: { slug: string } }>(
    "/v1/public/neighborhoods/:slug/pins",
    {
      schema: {
        tags: ["Mapa Público"],
        summary: "Lista todos os pinos publicados dentro de um bairro específico",
        params: zodToOpenApi(NeighborhoodSlugParamSchema),
        response: {
          200: apiEnvelopeSchema("Pinos do bairro"),
          ...errorResponses(400),
        },
      },
    },
    mapController.listNeighborhoodPins
  );

  app.get(
    "/v1/public/pins/rarity",
    {
      schema: {
        tags: ["Mapa Público"],
        summary:
          "Retorna percentual comunitário de jogadores que encontraram cada pino",
        response: { 200: apiEnvelopeSchema("Raridade comunitária de pinos") },
      },
    },
    mapController.getPinRarityMap
  );

  app.post(
    "/v1/public/routes/optimize",
    {
      config: { rateLimit: { max: routePlanRateMax, timeWindow: routePlanRateWindowMs } },
      schema: {
        tags: ["Mapa Público"],
        summary:
          "Calcula a menor rota 2-opt pelas vias de Leonida para coletar itens pendentes no mapa",
        body: zodToOpenApi(OptimizeRouteBodySchema),
        response: {
          200: apiEnvelopeSchema("Rota otimizada calculada"),
          ...errorResponses(400, 429),
        },
      },
    },
    mapController.optimizeRoute
  );

  app.post(
    "/v1/public/routes/plan",
    {
      config: { rateLimit: { max: routePlanRateMax, timeWindow: routePlanRateWindowMs } },
      schema: {
        tags: ["Mapa Público"],
        summary:
          "Traça rota GPS pelas ruas de Leonida (A* + 2-opt opcional) com sugestões de locais próximos ao trajeto",
        body: zodToOpenApi(PlanStreetRouteBodySchema),
        response: {
          200: apiEnvelopeSchema("Rota viária traçada"),
          ...errorResponses(400, 429),
        },
      },
    },
    mapController.planStreetRoute
  );

  app.get(
    "/v1/public/cheats",
    {
      schema: {
        tags: ["Códigos de Trapaça"],
        summary:
          "Lista códigos de trapaça de GTA 6 (PS5, Xbox, PC e Celular) com filtro e paginação",
        querystring: zodToOpenApi(CheatsQuerySchema),
        response: {
          200: apiEnvelopeSchema("Lista de códigos de trapaça"),
          ...errorResponses(400),
        },
      },
    },
    cheatController.listCheats
  );

  app.get<{ Params: { slug: string } }>(
    "/v1/public/cheats/:slug",
    {
      schema: {
        tags: ["Códigos de Trapaça"],
        summary: "Retorna um código de trapaça específico pelo slug",
        params: zodToOpenApi(CheatSlugParamSchema),
        response: {
          200: apiEnvelopeSchema("Detalhes do código de trapaça"),
          ...errorResponses(400, 404),
        },
      },
    },
    cheatController.getCheatBySlug
  );

  app.get<{ Params: { username: string } }>(
    "/v1/public/users/:username",
    {
      schema: {
        tags: ["Perfis Públicos"],
        summary:
          "Retorna o perfil público de um usuário (@username), progresso e contribuições aprovadas",
        params: zodToOpenApi(PublicUsernameParamSchema),
        response: {
          200: apiEnvelopeSchema("Perfil público do jogador"),
          ...errorResponses(400, 404),
        },
      },
    },
    publicProfileController.getPublicProfile
  );

  app.get<{ Params: { slug: string } }>(
    "/v1/public/pins/:slug/tips",
    {
      schema: {
        tags: ["Comunidade"],
        summary:
          "Lista dicas da comunidade ordenadas por votos úteis para um pino",
        params: zodToOpenApi(TipPinSlugParamSchema),
        querystring: zodToOpenApi(PinTipsQuerySchema),
        response: {
          200: apiEnvelopeSchema("Dicas do pino"),
          ...errorResponses(400, 404),
        },
      },
    },
    pinTipController.listPinTips
  );

  app.post(
    "/v1/public/telemetry/events",
    {
      preHandler: [authGuard.optionalAuth],
      config: { rateLimit: { max: telemetryRateMax, timeWindow: telemetryRateWindowMs } },
      schema: {
        tags: ["Observabilidade"],
        summary:
          "Ingere lote de eventos de uso, rotas, buscas e erros do cliente para análise no Grafana",
        body: zodToOpenApi(IngestTelemetryBodySchema),
        response: {
          202: apiEnvelopeSchema("Telemetria aceita"),
          ...errorResponses(400, 429),
        },
      },
    },
    telemetryController.ingestEvents
  );

  /* --- Fashion & Outfits --- */
  app.get(
    "/v1/public/fashion/config",
    {
      schema: {
        tags: ["Moda & Outfits"],
        summary: "Metadados de personagens, slots de roupas e lojas de Leonida",
        response: { 200: apiEnvelopeSchema("Metadados de moda") },
      },
    },
    fashionController.getConfig
  );

  app.get(
    "/v1/public/fashion/items",
    {
      schema: {
        tags: ["Moda & Outfits"],
        summary: "Lista peças aprovadas de todas as lojas para montar outfits",
        querystring: zodToOpenApi(ApprovedStoreItemsQuerySchema),
        response: {
          200: apiEnvelopeSchema("Lista de peças"),
          ...errorResponses(400),
        },
      },
    },
    fashionController.listApprovedItems
  );

  app.get<{ Params: { pinSlug: string } }>(
    "/v1/public/fashion/stores/:pinSlug/items",
    {
      schema: {
        tags: ["Moda & Outfits"],
        summary: "Lista catálogo de peças vendidas em uma loja específica do mapa",
        params: zodToOpenApi(StorePinSlugParamSchema),
        querystring: zodToOpenApi(StoreItemsQuerySchema),
        response: {
          200: apiEnvelopeSchema("Itens da loja"),
          ...errorResponses(400, 404),
        },
      },
    },
    fashionController.listStoreItemsByPin
  );

  app.get(
    "/v1/public/outfits",
    {
      schema: {
        tags: ["Moda & Outfits"],
        summary: "Lista outfits curados e da comunidade com filtros e paginação",
        querystring: zodToOpenApi(OutfitsQuerySchema),
        response: {
          200: apiEnvelopeSchema("Lista de outfits"),
          ...errorResponses(400),
        },
      },
    },
    fashionController.listOutfits
  );

  app.get<{ Params: { slug: string } }>(
    "/v1/public/outfits/:slug",
    {
      schema: {
        tags: ["Moda & Outfits"],
        summary: "Retorna outfit completo com peças e paradas de lojas no mapa",
        params: zodToOpenApi(OutfitSlugParamSchema),
        response: {
          200: apiEnvelopeSchema("Detalhes do outfit"),
          ...errorResponses(400, 404),
        },
      },
    },
    fashionController.getOutfitBySlug
  );

  /* --- Vehicles --- */
  app.get(
    "/v1/public/vehicles/config",
    {
      schema: {
        tags: ["Veículos & Garagem"],
        summary: "Metadados de classes e métodos de obtenção de veículos",
        response: { 200: apiEnvelopeSchema("Metadados de veículos") },
      },
    },
    vehicleController.getConfig
  );

  app.get<{ Params: { pinSlug: string } }>(
    "/v1/public/vehicles/by-pin/:pinSlug",
    {
      schema: {
        tags: ["Veículos & Garagem"],
        summary: "Lista veículos ligados a um pino de spawn ou mod shop",
        params: zodToOpenApi(VehiclePinSlugParamSchema),
        response: {
          200: apiEnvelopeSchema("Veículos do pino"),
          ...errorResponses(400, 404),
        },
      },
    },
    vehicleController.listVehiclesByPin
  );

  app.get(
    "/v1/public/vehicles",
    {
      schema: {
        tags: ["Veículos & Garagem"],
        summary: "Lista veículos com filtros por classe, método, WAiNK e Key Cloner",
        querystring: zodToOpenApi(VehiclesQuerySchema),
        response: {
          200: apiEnvelopeSchema("Catálogo de veículos"),
          ...errorResponses(400),
        },
      },
    },
    vehicleController.listVehicles
  );

  app.get<{ Params: { slug: string } }>(
    "/v1/public/vehicles/:slug",
    {
      schema: {
        tags: ["Veículos & Garagem"],
        summary: "Detalhes técnicos, spawns e oficina recomendada de um veículo",
        params: zodToOpenApi(VehicleSlugParamSchema),
        response: {
          200: apiEnvelopeSchema("Ficha do veículo"),
          ...errorResponses(400, 404),
        },
      },
    },
    vehicleController.getVehicleBySlug
  );

  /* --- Easter Eggs & Step Guides --- */
  app.get(
    "/v1/public/easter-eggs/config",
    {
      schema: {
        tags: ["Easter Eggs & Guias"],
        summary: "Metadados de categorias e dificuldades de guias",
        response: { 200: apiEnvelopeSchema("Metadados de Easter Eggs") },
      },
    },
    easterEggController.getConfig
  );

  app.get<{ Params: { pinSlug: string } }>(
    "/v1/public/easter-eggs/by-pin/:pinSlug",
    {
      schema: {
        tags: ["Easter Eggs & Guias"],
        summary: "Retorna o guia passo a passo vinculado a um pino de mistério",
        params: zodToOpenApi(EasterEggPinSlugParamSchema),
        response: {
          200: apiEnvelopeSchema("Guia por pino"),
          ...errorResponses(400, 404),
        },
      },
    },
    easterEggController.getGuideByPin
  );

  app.get(
    "/v1/public/easter-eggs",
    {
      schema: {
        tags: ["Easter Eggs & Guias"],
        summary: "Lista guias passo a passo de Easter Eggs com filtros e paginação",
        querystring: zodToOpenApi(EasterEggsQuerySchema),
        response: {
          200: apiEnvelopeSchema("Guias de Easter Eggs"),
          ...errorResponses(400),
        },
      },
    },
    easterEggController.listGuides
  );

  app.get<{ Params: { slug: string } }>(
    "/v1/public/easter-eggs/:slug",
    {
      schema: {
        tags: ["Easter Eggs & Guias"],
        summary: "Detalhes de um guia de Easter Egg com triggers, recompensas e passos",
        params: zodToOpenApi(EasterEggSlugParamSchema),
        response: {
          200: apiEnvelopeSchema("Guia detalhado"),
          ...errorResponses(400, 404),
        },
      },
    },
    easterEggController.getGuideBySlug
  );

  if (progressController) {
    app.get(
      "/v1/public/progress/catalog",
      {
        schema: {
          tags: ["Progresso 100% & Guias"],
          summary:
            "Catálogo de 100%, missões perdíveis, 20 sets colecionáveis, 43 coleções de veículos, 255 animais, 55 troféus e 80 desafios",
          response: { 200: apiEnvelopeSchema("Catálogo de Progresso 100%") },
        },
      },
      progressController.getCatalog
    );

    app.get<{ Params: { shareSlug: string } }>(
      "/v1/public/saves/shared/:shareSlug",
      {
        schema: {
          tags: ["Progresso 100% & Guias"],
          summary: "Consulta progresso público compartilhado de um jogador",
          params: zodToOpenApi(ShareSlugParamSchema),
          response: {
            200: apiEnvelopeSchema("Progresso compartilhado"),
            ...errorResponses(400, 404),
          },
        },
      },
      progressController.getSharedProgress
    );
  }

  if (contactController) {
    app.post(
      "/v1/public/contact",
      {
        config: {
          rateLimit: {
            max: 5,
            timeWindow: "1 hour",
          },
        },
        schema: {
          tags: ["Público"],
          summary:
            "Envia mensagem de contato para as caixas oficiais @vcguide.com.br (suporte, comercial, LGPD ou DMCA)",
          body: zodToOpenApi(ContactBodySchema),
          response: {
            202: apiEnvelopeSchema("Mensagem recebida"),
            ...errorResponses(400, 429, 503),
          },
        },
      },
      contactController.submit
    );
  }
}
