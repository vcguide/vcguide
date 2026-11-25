import type { FastifyInstance } from "fastify";
import type { AdminOpsController } from "../controllers/AdminOpsController.js";
import type { AuthController } from "../controllers/AuthController.js";
import type { ChecklistController } from "../controllers/ChecklistController.js";
import type { CommunityController } from "../controllers/CommunityController.js";
import type { PrivateSystemController } from "../controllers/PrivateSystemController.js";
import type { PublicMapController } from "../controllers/PublicMapController.js";
import type { RoleController } from "../controllers/RoleController.js";
import type { AuthGuard } from "../middlewares/AuthGuard.js";

export function registerPrivateRoutes(
  app: FastifyInstance,
  authGuard: AuthGuard,
  privateController: PrivateSystemController,
  authController: AuthController,
  roleController: RoleController,
  checklistController: ChecklistController,
  mapController?: PublicMapController,
  communityController?: CommunityController,
  adminOpsController?: AdminOpsController
): void {
  app.get(
    "/v1/me",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary: "Retorna perfil autenticado, cargos ativos e permissões",
        security: [{ bearerAuth: [] }],
      },
    },
    privateController.getMe
  );

  app.patch(
    "/v1/me/preferences",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary: "Atualiza preferências da conta (idioma preferido, ocultar concluídos)",
        security: [{ bearerAuth: [] }],
      },
    },
    privateController.updatePreferences
  );

  app.patch(
    "/v1/me/profile",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary: "Atualiza o nome de exibição do usuário autenticado",
        security: [{ bearerAuth: [] }],
      },
    },
    privateController.updateProfile
  );

  app.patch(
    "/v1/me/password",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary: "Altera a senha da conta autenticada mediante confirmação da senha atual",
        security: [{ bearerAuth: [] }],
      },
    },
    privateController.changePassword
  );

  app.get(
    "/v1/me/export",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary: "Exporta os dados pessoais do titular autenticado em JSON (LGPD Art. 18)",
        security: [{ bearerAuth: [] }],
      },
    },
    privateController.exportMe
  );

  app.delete(
    "/v1/me",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary: "Exclui permanentemente a conta autenticada mediante confirmação de senha (LGPD Art. 18)",
        security: [{ bearerAuth: [] }],
      },
    },
    privateController.deleteMe
  );

  app.post(
    "/v1/auth/logout",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Autenticação"],
        summary: "Encerra a sessão ativa (calcula duration e invalida Redis)",
        security: [{ bearerAuth: [] }],
      },
    },
    authController.logout
  );

  app.post(
    "/v1/auth/refresh",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Autenticação"],
        summary: "Renova janela deslizante da sessão ativa",
        security: [{ bearerAuth: [] }],
      },
    },
    authController.refresh
  );

  app.get(
    "/v1/me/sessions",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary: "Lista o histórico de sessões do usuário autenticado",
        security: [{ bearerAuth: [] }],
      },
    },
    authController.listSessions
  );

  app.delete<{ Params: { id: string } }>(
    "/v1/me/sessions/:id",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary: "Revoga uma sessão específica do próprio usuário",
        security: [{ bearerAuth: [] }],
      },
    },
    authController.revokeSession
  );

  app.get(
    "/v1/admin/roles",
    {
      preHandler: [authGuard.requirePermission("roles:manage")],
      schema: {
        tags: ["Administração"],
        summary: "Lista todos os cargos cadastrados no sistema",
        security: [{ bearerAuth: [] }],
      },
    },
    roleController.list
  );

  app.post(
    "/v1/admin/roles",
    {
      preHandler: [authGuard.requirePermission("roles:manage")],
      schema: {
        tags: ["Administração"],
        summary: "Cria um novo cargo customizado",
        security: [{ bearerAuth: [] }],
      },
    },
    roleController.create
  );

  app.post<{ Params: { id: string } }>(
    "/v1/admin/users/:id/roles",
    {
      preHandler: [authGuard.requirePermission("roles:manage")],
      schema: {
        tags: ["Administração"],
        summary: "Atribui cargo a um usuário com trilha de auditoria",
        security: [{ bearerAuth: [] }],
      },
    },
    roleController.assignToUser
  );

  app.get(
    "/v1/checklist",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Checklist"],
        summary: "Retorna IDs dos pinos marcados como encontrados pelo usuário (Redis + PostgreSQL)",
        security: [{ bearerAuth: [] }],
      },
    },
    checklistController.getChecklist
  );

  app.post(
    "/v1/checklist/sync",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Checklist"],
        summary: "Sincroniza progresso local do navegador com a nuvem (merge, replace_cloud ou cloud_only)",
        security: [{ bearerAuth: [] }],
      },
    },
    checklistController.syncChecklist
  );

  app.put<{ Params: { pinId: string } }>(
    "/v1/checklist/:pinId",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Checklist"],
        summary: "Marca um pino como encontrado na conta autenticada (PostgreSQL + Redis)",
        security: [{ bearerAuth: [] }],
      },
    },
    checklistController.markPin
  );

  app.delete<{ Params: { pinId: string } }>(
    "/v1/checklist/:pinId",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Checklist"],
        summary: "Desmarca um pino como encontrado na conta autenticada (PostgreSQL + Redis)",
        security: [{ bearerAuth: [] }],
      },
    },
    checklistController.unmarkPin
  );

  if (mapController) {
    app.patch<{ Params: { slug: string } }>(
      "/v1/pins/:slug/media",
      {
        bodyLimit: 10 * 1024 * 1024,
        preHandler: [authGuard.requirePermission("pins:verify")],
        schema: {
          tags: ["Mapa Privado"],
          summary:
            "Atualiza as imagens de alta resolução (GTA VI e Flórida Real) de um pino no PostgreSQL (RBAC: pins:verify)",
          security: [{ bearerAuth: [] }],
        },
      },
      mapController.updatePinMedia
    );
  }

  if (communityController) {
    app.post<{ Params: { slug: string } }>(
      "/v1/pins/:slug/videos",
      {
        preHandler: [authGuard.requireAuth],
        schema: {
          tags: ["Comunidade & Vídeos"],
          summary:
            "Envia guia curto em vídeo (YouTube, Shorts, TikTok ou Reels) com crédito ao criador BR",
          security: [{ bearerAuth: [] }],
        },
      },
      communityController.submitVideo
    );

    app.post<{ Params: { slug: string } }>(
      "/v1/pins/:slug/photos",
      {
        bodyLimit: 10 * 1024 * 1024,
        preHandler: [authGuard.requireAuth],
        schema: {
          tags: ["Comunidade & Fotos"],
          summary:
            "Envia nova foto (GTA VI ou Flórida Real) para aprovação com crédito ao @usuário",
          security: [{ bearerAuth: [] }],
        },
      },
      communityController.submitPhoto
    );

    app.post(
      "/v1/pins/submissions",
      {
        preHandler: [authGuard.requireAuth],
        schema: {
          tags: ["Comunidade"],
          summary: "Sugere um novo marcador no mapa para análise da moderação",
          security: [{ bearerAuth: [] }],
        },
      },
      communityController.submitNewPin
    );

    app.post<{ Params: { id: string } }>(
      "/v1/videos/:id/vote",
      {
        preHandler: [authGuard.requireAuth],
        schema: {
          tags: ["Comunidade & Vídeos"],
          summary: "Registra voto útil em um guia em vídeo",
          security: [{ bearerAuth: [] }],
        },
      },
      communityController.voteVideo
    );

    app.post<{ Params: { slug: string } }>(
      "/v1/pins/:slug/tips",
      {
        preHandler: [authGuard.requireAuth],
        schema: {
          tags: ["Comunidade"],
          summary: "Publica uma dica curta da comunidade em um pino do mapa",
          security: [{ bearerAuth: [] }],
        },
      },
      communityController.submitPinTip
    );

    app.post<{ Params: { id: string } }>(
      "/v1/tips/:id/vote",
      {
        preHandler: [authGuard.requireAuth],
        schema: {
          tags: ["Comunidade"],
          summary: "Registra voto útil em uma dica da comunidade",
          security: [{ bearerAuth: [] }],
        },
      },
      communityController.votePinTip
    );

    app.get(
      "/v1/me/submissions",
      {
        preHandler: [authGuard.requireAuth],
        schema: {
          tags: ["Privado"],
          summary: "Lista os envios de fotos, vídeos e novos pinos feitos pelo usuário autenticado",
          security: [{ bearerAuth: [] }],
        },
      },
      communityController.listMySubmissions
    );

    app.get<{ Querystring: { status?: string } }>(
      "/v1/admin/submissions",
      {
        preHandler: [authGuard.requirePermission("moderation:review")],
        schema: {
          tags: ["Moderação"],
          summary: "Lista submissões da comunidade na fila de moderação",
          security: [{ bearerAuth: [] }],
        },
      },
      communityController.listSubmissions
    );

    app.post<{ Params: { id: string } }>(
      "/v1/admin/submissions/:id/review",
      {
        preHandler: [authGuard.requirePermission("moderation:review")],
        schema: {
          tags: ["Moderação"],
          summary: "Aprova ou rejeita uma submissão pendente (atualiza pin_videos e limpa cache Redis)",
          security: [{ bearerAuth: [] }],
        },
      },
      communityController.reviewSubmission
    );
  }

  if (adminOpsController) {
    app.get(
      "/v1/admin/overview",
      {
        preHandler: [authGuard.requirePermission("admin:ops")],
        schema: {
          tags: ["Administração"],
          summary: "Resumo operacional ao vivo (PostgreSQL, Redis, sessões, envios e erros)",
          security: [{ bearerAuth: [] }],
        },
      },
      adminOpsController.getOverview
    );

    app.get<{ Querystring: { pattern?: string } }>(
      "/v1/admin/redis",
      {
        preHandler: [authGuard.requirePermission("admin:ops")],
        schema: {
          tags: ["Administração"],
          summary: "Inspeciona métricas do Redis e chaves gta6maps:* via SCAN seguro",
          security: [{ bearerAuth: [] }],
        },
      },
      adminOpsController.getRedis
    );

    app.delete(
      "/v1/admin/redis/key",
      {
        preHandler: [authGuard.requirePermission("redis:manage")],
        schema: {
          tags: ["Administração"],
          summary: "Remove uma chave específica do Redis (namespace gta6maps:*)",
          security: [{ bearerAuth: [] }],
        },
      },
      adminOpsController.deleteRedisKey
    );

    app.post(
      "/v1/admin/redis/flush-prefix",
      {
        preHandler: [authGuard.requirePermission("redis:manage")],
        schema: {
          tags: ["Administração"],
          summary: "Limpa chaves Redis por prefixo via SCAN + PIPELINE DEL",
          security: [{ bearerAuth: [] }],
        },
      },
      adminOpsController.flushRedisPrefix
    );

    app.get(
      "/v1/admin/database",
      {
        preHandler: [authGuard.requirePermission("admin:ops")],
        schema: {
          tags: ["Administração"],
          summary: "Diagnóstico do PostgreSQL (tamanho, conexões, pool e tabelas)",
          security: [{ bearerAuth: [] }],
        },
      },
      adminOpsController.getDatabase
    );

    app.get<{ Querystring: { status?: string } }>(
      "/v1/admin/errors",
      {
        preHandler: [authGuard.requirePermission("admin:ops")],
        schema: {
          tags: ["Administração"],
          summary: "Lista incidentes registrados em log_errors pelo ErrorAuditor",
          security: [{ bearerAuth: [] }],
        },
      },
      adminOpsController.listErrors
    );

    app.patch<{ Params: { id: string } }>(
      "/v1/admin/errors/:id/resolve",
      {
        preHandler: [authGuard.requirePermission("admin:ops")],
        schema: {
          tags: ["Administração"],
          summary: "Marca um incidente de log_errors como RESOLVED",
          security: [{ bearerAuth: [] }],
        },
      },
      adminOpsController.resolveError
    );

    app.get<{ Querystring: { q?: string } }>(
      "/v1/admin/users",
      {
        preHandler: [authGuard.requirePermission("admin:ops")],
        schema: {
          tags: ["Administração"],
          summary: "Lista e busca usuários cadastrados e seus cargos",
          security: [{ bearerAuth: [] }],
        },
      },
      adminOpsController.listUsers
    );
  }
}
