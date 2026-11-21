import type { FastifyInstance } from "fastify";
import type { AuthController } from "../controllers/AuthController.js";
import type { PublicSystemController } from "../controllers/PublicSystemController.js";

export function registerPublicRoutes(
  app: FastifyInstance,
  systemController: PublicSystemController,
  authController: AuthController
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
}
