import type { FastifyInstance } from "fastify";
import {
  type AdminOpsController,
  AdminUsersQuerySchema,
  ErrorLogStatusQuerySchema,
  FlushRedisPrefixSchema,
  UpdateErrorStatusBodySchema,
  UpdateUserPlanBodySchema,
  UpdateUserStatusBodySchema,
} from "../controllers/AdminOpsController.js";
import {
  type AdminEmailController,
  SendBroadcastAutomatedEmailBodySchema,
  SendTestAutomatedEmailBodySchema,
  UpdateAutomatedEmailBodySchema,
} from "../controllers/AdminEmailController.js";
import {
  type AdminPinController,
  AdminPinIdParamSchema,
  AdminPinsQuerySchema,
  CreateAdminPinBodySchema,
  UpdateAdminPinBodySchema,
} from "../controllers/AdminPinController.js";
import {
  type AuthController,
  SessionsQuerySchema,
} from "../controllers/AuthController.js";
import {
  type CheatController,
  CheatSlugParamSchema,
  CreateCheatBodySchema,
  UpdateCheatBodySchema,
} from "../controllers/CheatController.js";
import {
  type EasterEggController,
  EasterEggGuideIdParamSchema,
  EasterEggModerationIdParamSchema,
  EasterEggSlugParamSchema,
  EasterEggStepParamsSchema,
  ModerationEasterEggQuerySchema,
  ReviewEasterEggGuideBodySchema,
  SubmitEasterEggGuideBodySchema,
  SubmitEasterEggStepBodySchema,
  UpdateAdminEasterEggBodySchema,
} from "../controllers/EasterEggController.js";
import {
  CreateOutfitBodySchema,
  type FashionController,
  FashionItemIdParamSchema,
  ModerationFashionQuerySchema,
  OutfitSlugParamSchema,
  ReviewFashionItemBodySchema,
  SubmitStoreItemBodySchema,
  UpdateAdminOutfitBodySchema,
  UpdateAdminStoreItemBodySchema,
} from "../controllers/FashionController.js";
import {
  AddGarageBodySchema,
  GarageVehicleIdParamSchema,
  ModerationVehicleQuerySchema,
  ReviewVehicleBodySchema,
  SubmitVehicleBodySchema,
  UpdateAdminVehicleBodySchema,
  type VehicleController,
  VehicleModerationIdParamSchema,
  VehicleSlugParamSchema,
} from "../controllers/VehicleController.js";
import {
  type ChecklistController,
  ChecklistPinIdParamSchema,
  SyncChecklistBodySchema,
} from "../controllers/ChecklistController.js";
import {
  type ModerationController,
  ReviewSubmissionBodySchema,
  SubmissionIdParamSchema,
  SubmissionsQuerySchema,
  SubmitNewPinBodySchema,
  UpdateSubmissionAdminBodySchema,
} from "../controllers/ModerationController.js";
import {
  ListPersonalNotesQuerySchema,
  type PersonalNoteController,
  PersonalNoteTargetParamsSchema,
  UpsertPersonalNoteBodySchema,
} from "../controllers/PersonalNoteController.js";
import {
  MediaPinSlugParamSchema,
  type PinMediaController,
  SubmitPhotoBodySchema,
  UpdatePinMediaBodySchema,
} from "../controllers/PinMediaController.js";
import {
  type PinTipController,
  SubmitPinTipBodySchema,
  TipIdParamSchema,
  TipPinSlugParamSchema,
  UpdatePinTipBodySchema,
} from "../controllers/PinTipController.js";
import {
  ChangePasswordBodySchema,
  ConfirmEmailVerificationBodySchema,
  DeleteAccountBodySchema,
  type PrivateSystemController,
  RequestEmailVerificationBodySchema,
  UpdatePreferencesBodySchema,
  UpdateProfileBodySchema,
} from "../controllers/PrivateSystemController.js";
import {
  AssignRoleSchema,
  CreateRoleSchema,
  type RoleController,
  RoleHistoryQuerySchema,
  UpdateRoleSchema,
} from "../controllers/RoleController.js";
import {
  CreateSaveSlotBodySchema,
  type ProgressController,
  ProgressQuerySchema,
  SaveSlotIdParamSchema,
  SyncProgressBodySchema,
  UpdateSaveSlotBodySchema,
  UpsertProgressEntryBodySchema,
} from "../controllers/ProgressController.js";
import {
  SubmitVideoBodySchema,
  UpdateVideoBodySchema,
  type VideoGuideController,
  VideoIdParamSchema,
  VideoPinSlugParamSchema,
} from "../controllers/VideoGuideController.js";
import {
  apiEnvelopeSchema,
  errorResponses,
  zodToOpenApi,
} from "../helpers/openapiSchema.js";
import type { AuthGuard } from "../middlewares/AuthGuard.js";

export interface PrivateRouteControllers {
  authGuard: AuthGuard;
  privateController: PrivateSystemController;
  authController: AuthController;
  roleController: RoleController;
  checklistController: ChecklistController;
  pinMediaController: PinMediaController;
  videoGuideController: VideoGuideController;
  pinTipController: PinTipController;
  moderationController: ModerationController;
  adminOpsController: AdminOpsController;
  adminEmailController?: AdminEmailController;
  adminPinController: AdminPinController;
  cheatController: CheatController;
  fashionController: FashionController;
  vehicleController: VehicleController;
  easterEggController: EasterEggController;
  personalNoteController: PersonalNoteController;
  progressController?: ProgressController;
}

const idempotencyHeaderDoc = {
  type: "object",
  properties: {
    "idempotency-key": {
      type: "string",
      minLength: 1,
      maxLength: 128,
      description: "Chave opcional de idempotência válida por 24h",
    },
  },
};

export function registerPrivateRoutes(
  app: FastifyInstance,
  controllers: PrivateRouteControllers
): void {
  const {
    authGuard,
    privateController,
    authController,
    roleController,
    checklistController,
    pinMediaController,
    videoGuideController,
    pinTipController,
    moderationController,
    adminOpsController,
    adminEmailController,
    adminPinController,
    cheatController,
    fashionController,
    vehicleController,
    easterEggController,
    personalNoteController,
    progressController,
  } = controllers;

  app.get(
    "/v1/me",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary: "Retorna perfil autenticado, cargos ativos e permissões",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Perfil autenticado"),
          ...errorResponses(401),
        },
      },
    },
    privateController.getMe
  );

  app.get(
    "/v1/me/preferences",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary: "Retorna preferências salvas da conta autenticada",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Preferências do usuário"),
          ...errorResponses(401),
        },
      },
    },
    privateController.getPreferences
  );

  app.patch(
    "/v1/me/preferences",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary:
          "Atualiza preferências da conta (idioma preferido, ocultar concluídos)",
        security: [{ bearerAuth: [] }],
        body: zodToOpenApi(UpdatePreferencesBodySchema),
        response: {
          200: apiEnvelopeSchema("Preferências atualizadas"),
          ...errorResponses(400, 401),
        },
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
        summary:
          "Atualiza nome de exibição (7d), @usuário (30d), e-mail (30d) e avatar do usuário autenticado",
        security: [{ bearerAuth: [] }],
        body: zodToOpenApi(UpdateProfileBodySchema),
        response: {
          200: apiEnvelopeSchema("Perfil atualizado"),
          ...errorResponses(400, 401, 409),
        },
      },
    },
    privateController.updateProfile
  );

  app.post(
    "/v1/me/email/request-verification",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary:
          "Solicita código de 6 dígitos para confirmar o e-mail da conta autenticada",
        security: [{ bearerAuth: [] }],
        body: zodToOpenApi(RequestEmailVerificationBodySchema),
        response: {
          200: apiEnvelopeSchema("Código de confirmação enviado"),
          ...errorResponses(400, 401, 409, 429, 503),
        },
      },
    },
    privateController.requestMyEmailVerification
  );

  app.post(
    "/v1/me/email/confirm-verification",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary:
          "Confirma o e-mail da conta autenticada via código de 6 dígitos e dispara boas-vindas",
        security: [{ bearerAuth: [] }],
        body: zodToOpenApi(ConfirmEmailVerificationBodySchema),
        response: {
          200: apiEnvelopeSchema("E-mail confirmado"),
          ...errorResponses(400, 401, 403, 409, 429),
        },
      },
    },
    privateController.confirmMyEmailVerification
  );

  app.patch(
    "/v1/me/password",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary:
          "Altera a senha da conta autenticada mediante confirmação da senha atual",
        security: [{ bearerAuth: [] }],
        body: zodToOpenApi(ChangePasswordBodySchema),
        response: {
          200: apiEnvelopeSchema("Senha atualizada"),
          ...errorResponses(400, 401, 429),
        },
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
        summary:
          "Exporta os dados pessoais do titular autenticado em JSON (LGPD Art. 18)",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Dados pessoais exportados"),
          ...errorResponses(401, 429),
        },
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
        summary:
          "Exclui permanentemente a conta autenticada mediante confirmação de @usuário, e-mail e senha (LGPD Art. 18)",
        security: [{ bearerAuth: [] }],
        body: zodToOpenApi(DeleteAccountBodySchema),
        response: {
          200: apiEnvelopeSchema("Conta excluída"),
          ...errorResponses(400, 401, 429),
        },
      },
    },
    privateController.deleteMe
  );

  app.post(
    "/v1/me/delete",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary:
          "Exclui permanentemente a conta via POST (compatível com proxies que restringem corpo em DELETE)",
        security: [{ bearerAuth: [] }],
        body: zodToOpenApi(DeleteAccountBodySchema),
        response: {
          200: apiEnvelopeSchema("Conta excluída"),
          ...errorResponses(400, 401, 429),
        },
      },
    },
    privateController.deleteMe
  );

  /* --- Personal Private Notes (/v1/me/notes) --- */
  app.get(
    "/v1/me/notes",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary: "Lista todas as anotações pessoais privadas do usuário autenticado",
        security: [{ bearerAuth: [] }],
        querystring: zodToOpenApi(ListPersonalNotesQuerySchema),
        response: {
          200: apiEnvelopeSchema("Anotações pessoais listadas"),
          ...errorResponses(400, 401),
        },
      },
    },
    personalNoteController.listNotes
  );

  app.put<{ Params: { targetType: string; targetSlug: string } }>(
    "/v1/me/notes/:targetType/:targetSlug",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary: "Salva ou atualiza anotação pessoal privada em pino, outfit, veículo, easter egg ou código",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(PersonalNoteTargetParamsSchema),
        body: zodToOpenApi(UpsertPersonalNoteBodySchema),
        response: {
          200: apiEnvelopeSchema("Anotação pessoal salva"),
          ...errorResponses(400, 401),
        },
      },
    },
    personalNoteController.upsertNote
  );

  app.delete<{ Params: { targetType: string; targetSlug: string } }>(
    "/v1/me/notes/:targetType/:targetSlug",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary: "Remove anotação pessoal privada do usuário autenticado",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(PersonalNoteTargetParamsSchema),
        response: {
          200: apiEnvelopeSchema("Anotação pessoal removida"),
          ...errorResponses(400, 401, 404),
        },
      },
    },
    personalNoteController.deleteNote
  );

  app.post(
    "/v1/auth/logout",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Autenticação"],
        summary: "Encerra a sessão ativa (calcula duration e invalida Redis)",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Sessão encerrada"),
          ...errorResponses(401),
        },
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
        summary: "Rotaciona jti e renova janela deslizante da sessão ativa",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Sessão renovada"),
          ...errorResponses(401),
        },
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
        querystring: zodToOpenApi(SessionsQuerySchema),
        response: {
          200: apiEnvelopeSchema("Lista de sessões"),
          ...errorResponses(400, 401),
        },
      },
    },
    authController.listSessions
  );

  app.delete(
    "/v1/me/sessions",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary: "Revoga todas as outras sessões ativas mantendo a sessão atual",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Outras sessões revogadas"),
          ...errorResponses(401),
        },
      },
    },
    authController.revokeOtherSessions
  );

  app.delete<{ Params: { id: string } }>(
    "/v1/me/sessions/:id",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary: "Revoga uma sessão específica do próprio usuário",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Sessão revogada"),
          ...errorResponses(400, 401, 404),
        },
      },
    },
    authController.revokeSession
  );

  /* --- Admin Roles CRUD --- */

  app.get(
    "/v1/admin/roles",
    {
      preHandler: [authGuard.requirePermission("roles:manage")],
      schema: {
        tags: ["Administração"],
        summary: "Lista todos os cargos cadastrados no sistema",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Cargos listados"),
          ...errorResponses(401, 403),
        },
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
        body: zodToOpenApi(CreateRoleSchema),
        response: {
          201: apiEnvelopeSchema("Cargo criado"),
          ...errorResponses(400, 401, 403, 409),
        },
      },
    },
    roleController.create
  );

  app.patch<{ Params: { id: string } }>(
    "/v1/admin/roles/:id",
    {
      preHandler: [authGuard.requirePermission("roles:manage")],
      schema: {
        tags: ["Administração"],
        summary: "Atualiza cargo (permissões, nome, cor, peso)",
        security: [{ bearerAuth: [] }],
        body: zodToOpenApi(UpdateRoleSchema),
        response: {
          200: apiEnvelopeSchema("Cargo atualizado"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    roleController.update
  );

  app.delete<{ Params: { id: string } }>(
    "/v1/admin/roles/:id",
    {
      preHandler: [authGuard.requirePermission("roles:manage")],
      schema: {
        tags: ["Administração"],
        summary: "Remove cargo customizado não-sistema",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Cargo removido"),
          ...errorResponses(400, 401, 403, 404, 409),
        },
      },
    },
    roleController.remove
  );

  app.post<{ Params: { id: string } }>(
    "/v1/admin/users/:id/roles",
    {
      preHandler: [authGuard.requirePermission("roles:manage")],
      schema: {
        tags: ["Administração"],
        summary: "Atribui cargo a um usuário com trilha de auditoria",
        security: [{ bearerAuth: [] }],
        body: zodToOpenApi(AssignRoleSchema),
        response: {
          200: apiEnvelopeSchema("Cargo atribuído"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    roleController.assignToUser
  );

  app.delete<{ Params: { id: string; code: string } }>(
    "/v1/admin/users/:id/roles/:code",
    {
      preHandler: [authGuard.requirePermission("roles:manage")],
      schema: {
        tags: ["Administração"],
        summary: "Revoga cargo adicional ou primário de um usuário",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Cargo revogado"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    roleController.revokeFromUser
  );

  app.get(
    "/v1/admin/role-history",
    {
      preHandler: [authGuard.requirePermission("roles:manage")],
      schema: {
        tags: ["Administração"],
        summary: "Lista histórico auditável de atribuições e revogações de cargo",
        security: [{ bearerAuth: [] }],
        querystring: zodToOpenApi(RoleHistoryQuerySchema),
        response: {
          200: apiEnvelopeSchema("Histórico de cargos"),
          ...errorResponses(400, 401, 403),
        },
      },
    },
    roleController.listHistory
  );

  /* --- Checklist CRUD --- */

  app.get(
    "/v1/checklist",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Checklist"],
        summary:
          "Retorna IDs dos pinos marcados como encontrados pelo usuário (Redis + PostgreSQL)",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Checklist carregado"),
          ...errorResponses(401),
        },
      },
    },
    checklistController.getChecklist
  );

  app.delete(
    "/v1/checklist",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Checklist"],
        summary: "Limpa todo o progresso de checklist na nuvem para a conta",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Checklist zerado"),
          ...errorResponses(401),
        },
      },
    },
    checklistController.clearChecklist
  );

  app.post(
    "/v1/checklist/sync",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Checklist"],
        summary:
          "Sincroniza progresso local do navegador com a nuvem (merge, replace_cloud ou cloud_only)",
        security: [{ bearerAuth: [] }],
        headers: idempotencyHeaderDoc,
        body: zodToOpenApi(SyncChecklistBodySchema),
        response: {
          200: apiEnvelopeSchema("Checklist sincronizado"),
          ...errorResponses(400, 401, 409, 422),
        },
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
        summary:
          "Marca um pino como encontrado na conta autenticada (PostgreSQL + Redis)",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(ChecklistPinIdParamSchema),
        response: {
          200: apiEnvelopeSchema("Pino marcado"),
          ...errorResponses(400, 401, 404),
        },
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
        summary:
          "Desmarca um pino como encontrado na conta autenticada (PostgreSQL + Redis)",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(ChecklistPinIdParamSchema),
        response: {
          200: apiEnvelopeSchema("Pino desmarcado"),
          ...errorResponses(400, 401),
        },
      },
    },
    checklistController.unmarkPin
  );

  /* --- Community Pins / Videos / Photos / Tips --- */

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
        params: zodToOpenApi(MediaPinSlugParamSchema),
        body: zodToOpenApi(UpdatePinMediaBodySchema),
        response: {
          200: apiEnvelopeSchema("Mídia atualizada"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    pinMediaController.updatePinMedia
  );

  app.post<{ Params: { slug: string } }>(
    "/v1/pins/:slug/videos",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Comunidade & Vídeos"],
        summary:
          "Envia guia curto em vídeo (YouTube, Shorts, TikTok ou Reels) com crédito ao criador BR",
        security: [{ bearerAuth: [] }],
        headers: idempotencyHeaderDoc,
        params: zodToOpenApi(VideoPinSlugParamSchema),
        body: zodToOpenApi(SubmitVideoBodySchema),
        response: {
          201: apiEnvelopeSchema("Vídeo enviado"),
          ...errorResponses(400, 401, 404, 409, 422, 429),
        },
      },
    },
    videoGuideController.submitVideo
  );

  app.delete<{ Params: { id: string } }>(
    "/v1/videos/:id",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Comunidade & Vídeos"],
        summary: "Exclui um guia em vídeo (autor ou moderador)",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(VideoIdParamSchema),
        response: {
          200: apiEnvelopeSchema("Vídeo removido"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    videoGuideController.deleteVideo
  );

  app.patch<{ Params: { id: string } }>(
    "/v1/videos/:id",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Comunidade & Vídeos"],
        summary: "Edita título, URL, autor ou timestamp de um guia em vídeo (autor ou moderador/admin)",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(VideoIdParamSchema),
        body: zodToOpenApi(UpdateVideoBodySchema),
        response: {
          200: apiEnvelopeSchema("Vídeo atualizado"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    videoGuideController.updateVideo
  );

  app.post<{ Params: { id: string } }>(
    "/v1/videos/:id/vote",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Comunidade & Vídeos"],
        summary: "Registra voto útil em um guia em vídeo",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(VideoIdParamSchema),
        response: {
          200: apiEnvelopeSchema("Voto registrado"),
          ...errorResponses(400, 401, 404, 429),
        },
      },
    },
    videoGuideController.voteVideo
  );

  app.delete<{ Params: { id: string } }>(
    "/v1/videos/:id/vote",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Comunidade & Vídeos"],
        summary: "Remove voto útil de um guia em vídeo",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(VideoIdParamSchema),
        response: {
          200: apiEnvelopeSchema("Voto removido"),
          ...errorResponses(400, 401, 404),
        },
      },
    },
    videoGuideController.unvoteVideo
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
        headers: idempotencyHeaderDoc,
        params: zodToOpenApi(MediaPinSlugParamSchema),
        body: zodToOpenApi(SubmitPhotoBodySchema),
        response: {
          201: apiEnvelopeSchema("Foto enviada"),
          ...errorResponses(400, 401, 404, 409, 422, 429),
        },
      },
    },
    pinMediaController.submitPhoto
  );

  app.post(
    "/v1/pins/submissions",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Comunidade"],
        summary: "Sugere um novo marcador no mapa para análise da moderação",
        security: [{ bearerAuth: [] }],
        headers: idempotencyHeaderDoc,
        body: zodToOpenApi(SubmitNewPinBodySchema),
        response: {
          201: apiEnvelopeSchema("Submissão registrada"),
          ...errorResponses(400, 401, 409, 422, 429),
        },
      },
    },
    moderationController.submitNewPin
  );

  app.post<{ Params: { slug: string } }>(
    "/v1/pins/:slug/tips",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Comunidade"],
        summary: "Publica uma dica curta da comunidade em um pino do mapa",
        security: [{ bearerAuth: [] }],
        headers: idempotencyHeaderDoc,
        params: zodToOpenApi(TipPinSlugParamSchema),
        body: zodToOpenApi(SubmitPinTipBodySchema),
        response: {
          201: apiEnvelopeSchema("Dica publicada"),
          ...errorResponses(400, 401, 404, 409, 422, 429),
        },
      },
    },
    pinTipController.submitPinTip
  );

  app.patch<{ Params: { id: string } }>(
    "/v1/tips/:id",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Comunidade"],
        summary: "Edita uma dica de autoria do usuário",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(TipIdParamSchema),
        body: zodToOpenApi(UpdatePinTipBodySchema),
        response: {
          200: apiEnvelopeSchema("Dica atualizada"),
          ...errorResponses(400, 401, 404),
        },
      },
    },
    pinTipController.updateTip
  );

  app.delete<{ Params: { id: string } }>(
    "/v1/tips/:id",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Comunidade"],
        summary: "Exclui uma dica (autor ou moderador)",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(TipIdParamSchema),
        response: {
          200: apiEnvelopeSchema("Dica excluída"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    pinTipController.deleteTip
  );

  app.post<{ Params: { id: string } }>(
    "/v1/tips/:id/vote",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Comunidade"],
        summary: "Registra voto útil em uma dica da comunidade",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(TipIdParamSchema),
        response: {
          200: apiEnvelopeSchema("Voto registrado"),
          ...errorResponses(400, 401, 404, 429),
        },
      },
    },
    pinTipController.votePinTip
  );

  app.delete<{ Params: { id: string } }>(
    "/v1/tips/:id/vote",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Comunidade"],
        summary: "Remove voto útil de uma dica",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(TipIdParamSchema),
        response: {
          200: apiEnvelopeSchema("Voto removido"),
          ...errorResponses(400, 401, 404),
        },
      },
    },
    pinTipController.unvotePinTip
  );

  app.get(
    "/v1/me/submissions",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary:
          "Lista os envios de fotos, vídeos e novos pinos feitos pelo usuário autenticado",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Meus envios listados"),
          ...errorResponses(401),
        },
      },
    },
    moderationController.listMySubmissions
  );

  app.delete<{ Params: { id: string } }>(
    "/v1/me/submissions/:id",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary: "Cancela/remove uma submissão pendente do próprio usuário",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(SubmissionIdParamSchema),
        response: {
          200: apiEnvelopeSchema("Submissão cancelada"),
          ...errorResponses(400, 401, 404),
        },
      },
    },
    moderationController.cancelMySubmission
  );

  /* --- Moderation --- */

  app.get<{
    Querystring: { status?: string; page?: string; limit?: string };
  }>(
    "/v1/admin/submissions",
    {
      preHandler: [authGuard.requirePermission("moderation:review")],
      schema: {
        tags: ["Moderação"],
        summary: "Lista submissões da comunidade na fila de moderação",
        security: [{ bearerAuth: [] }],
        querystring: zodToOpenApi(SubmissionsQuerySchema),
        response: {
          200: apiEnvelopeSchema("Fila de moderação"),
          ...errorResponses(400, 401, 403),
        },
      },
    },
    moderationController.listSubmissions
  );

  app.get<{ Params: { id: string } }>(
    "/v1/admin/submissions/:id",
    {
      preHandler: [authGuard.requirePermission("moderation:review")],
      schema: {
        tags: ["Moderação"],
        summary: "Consulta detalhes de uma submissão específica",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(SubmissionIdParamSchema),
        response: {
          200: apiEnvelopeSchema("Detalhes da submissão"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    moderationController.getSubmissionById
  );

  app.post<{ Params: { id: string } }>(
    "/v1/admin/submissions/:id/review",
    {
      preHandler: [authGuard.requirePermission("moderation:review")],
      schema: {
        tags: ["Moderação"],
        summary:
          "Aprova ou rejeita uma submissão pendente (atualiza pin_videos e limpa cache Redis)",
        security: [{ bearerAuth: [] }],
        headers: idempotencyHeaderDoc,
        params: zodToOpenApi(SubmissionIdParamSchema),
        body: zodToOpenApi(ReviewSubmissionBodySchema),
        response: {
          200: apiEnvelopeSchema("Submissão revisada"),
          ...errorResponses(400, 401, 403, 404, 409, 422),
        },
      },
    },
    moderationController.reviewSubmission
  );

  app.patch<{ Params: { id: string } }>(
    "/v1/admin/submissions/:id",
    {
      preHandler: [authGuard.requirePermission("moderation:review")],
      schema: {
        tags: ["Moderação"],
        summary: "Edita payload (imagem, vídeo, legenda, coordenadas) e nota de uma submissão",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(SubmissionIdParamSchema),
        body: zodToOpenApi(UpdateSubmissionAdminBodySchema),
        response: {
          200: apiEnvelopeSchema("Submissão atualizada"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    moderationController.updateSubmissionAdmin
  );

  app.delete<{ Params: { id: string } }>(
    "/v1/admin/submissions/:id",
    {
      preHandler: [authGuard.requirePermission("moderation:review")],
      schema: {
        tags: ["Moderação"],
        summary: "Remove definitivamente uma submissão da fila",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(SubmissionIdParamSchema),
        response: {
          200: apiEnvelopeSchema("Submissão removida"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    moderationController.deleteSubmissionAdmin
  );

  /* --- Admin Pins CRUD --- */

  app.get(
    "/v1/admin/pins",
    {
      preHandler: [authGuard.requirePermission("pins:manage")],
      schema: {
        tags: ["Administração"],
        summary: "Lista e filtra pinos administrativos (todos os status) paginados",
        security: [{ bearerAuth: [] }],
        querystring: zodToOpenApi(AdminPinsQuerySchema),
        response: {
          200: apiEnvelopeSchema("Pinos administrativos"),
          ...errorResponses(400, 401, 403),
        },
      },
    },
    adminPinController.listPins
  );

  app.post(
    "/v1/admin/pins",
    {
      preHandler: [authGuard.requirePermission("pins:manage")],
      schema: {
        tags: ["Administração"],
        summary: "Cria um pino diretamente no catálogo",
        security: [{ bearerAuth: [] }],
        body: zodToOpenApi(CreateAdminPinBodySchema),
        response: {
          201: apiEnvelopeSchema("Pino criado"),
          ...errorResponses(400, 401, 403, 409),
        },
      },
    },
    adminPinController.createPin
  );

  app.patch<{ Params: { id: string } }>(
    "/v1/admin/pins/:id",
    {
      preHandler: [authGuard.requirePermission("pins:manage")],
      schema: {
        tags: ["Administração"],
        summary: "Edita campos cadastrais, coordenadas ou status de um pino",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(AdminPinIdParamSchema),
        body: zodToOpenApi(UpdateAdminPinBodySchema),
        response: {
          200: apiEnvelopeSchema("Pino atualizado"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    adminPinController.updatePin
  );

  app.delete<{ Params: { id: string }; Querystring: { hard?: string } }>(
    "/v1/admin/pins/:id",
    {
      preHandler: [authGuard.requirePermission("pins:manage")],
      schema: {
        tags: ["Administração"],
        summary: "Arquiva (?hard omitido) ou remove permanentemente (?hard=1) um pino",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(AdminPinIdParamSchema),
        response: {
          200: apiEnvelopeSchema("Pino arquivado ou excluído"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    adminPinController.deletePin
  );

  /* --- Admin Cheats CRUD --- */

  app.post(
    "/v1/admin/cheats",
    {
      preHandler: [authGuard.requirePermission("cheats:manage")],
      schema: {
        tags: ["Administração"],
        summary: "Cria um novo código de trapaça e invalida cache",
        security: [{ bearerAuth: [] }],
        body: zodToOpenApi(CreateCheatBodySchema),
        response: {
          201: apiEnvelopeSchema("Código de trapaça criado"),
          ...errorResponses(400, 401, 403, 409),
        },
      },
    },
    cheatController.createCheat
  );

  app.patch<{ Params: { slug: string } }>(
    "/v1/admin/cheats/:slug",
    {
      preHandler: [authGuard.requirePermission("cheats:manage")],
      schema: {
        tags: ["Administração"],
        summary: "Atualiza um código de trapaça pelo slug",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(CheatSlugParamSchema),
        body: zodToOpenApi(UpdateCheatBodySchema),
        response: {
          200: apiEnvelopeSchema("Código de trapaça atualizado"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    cheatController.updateCheat
  );

  app.delete<{ Params: { slug: string } }>(
    "/v1/admin/cheats/:slug",
    {
      preHandler: [authGuard.requirePermission("cheats:manage")],
      schema: {
        tags: ["Administração"],
        summary: "Remove um código de trapaça pelo slug",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(CheatSlugParamSchema),
        response: {
          200: apiEnvelopeSchema("Código de trapaça removido"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    cheatController.deleteCheat
  );

  /* --- Admin Ops / Errors / Users --- */

  app.get(
    "/v1/admin/overview",
    {
      preHandler: [authGuard.requirePermission("admin:ops")],
      schema: {
        tags: ["Administração"],
        summary:
          "Resumo operacional ao vivo (PostgreSQL, Redis, sessões, envios e erros)",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Resumo operacional"),
          ...errorResponses(401, 403),
        },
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
        summary:
          "Inspeciona métricas do Redis e chaves gta6maps:* via SCAN seguro",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Inspeção Redis"),
          ...errorResponses(400, 401, 403),
        },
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
        summary:
          "Remove uma chave específica do Redis (via ?key= ou corpo JSON, namespace gta6maps:*)",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Chave removida"),
          ...errorResponses(400, 401, 403),
        },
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
        summary: "Limpa chaves Redis por prefixo via SCAN + PIPELINE UNLINK",
        security: [{ bearerAuth: [] }],
        body: zodToOpenApi(FlushRedisPrefixSchema),
        response: {
          200: apiEnvelopeSchema("Prefixo limpo"),
          ...errorResponses(400, 401, 403),
        },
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
        summary:
          "Diagnóstico do PostgreSQL (tamanho, conexões, pool e tabelas)",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Diagnóstico PostgreSQL"),
          ...errorResponses(401, 403),
        },
      },
    },
    adminOpsController.getDatabase
  );

  app.get<{ Querystring: { status?: string; page?: string; limit?: string } }>(
    "/v1/admin/errors",
    {
      preHandler: [authGuard.requirePermission("admin:ops")],
      schema: {
        tags: ["Administração"],
        summary:
          "Lista incidentes registrados em log_errors pelo ErrorAuditor",
        security: [{ bearerAuth: [] }],
        querystring: zodToOpenApi(ErrorLogStatusQuerySchema),
        response: {
          200: apiEnvelopeSchema("Logs de erro"),
          ...errorResponses(400, 401, 403),
        },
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
        response: {
          200: apiEnvelopeSchema("Incidente resolvido"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    adminOpsController.resolveError
  );

  app.patch<{ Params: { id: string } }>(
    "/v1/admin/errors/:id/status",
    {
      preHandler: [authGuard.requirePermission("admin:ops")],
      schema: {
        tags: ["Administração"],
        summary: "Atualiza o status de um incidente (OPEN, RESOLVED, IGNORED)",
        security: [{ bearerAuth: [] }],
        body: zodToOpenApi(UpdateErrorStatusBodySchema),
        response: {
          200: apiEnvelopeSchema("Status do incidente atualizado"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    adminOpsController.updateErrorStatus
  );

  app.get<{
    Querystring: {
      q?: string;
      status?: string;
      plan?: string;
      page?: string;
      limit?: string;
    };
  }>(
    "/v1/admin/users",
    {
      preHandler: [authGuard.requirePermission("admin:ops")],
      schema: {
        tags: ["Administração"],
        summary: "Lista e busca usuários cadastrados e seus cargos",
        security: [{ bearerAuth: [] }],
        querystring: zodToOpenApi(AdminUsersQuerySchema),
        response: {
          200: apiEnvelopeSchema("Usuários listados"),
          ...errorResponses(400, 401, 403),
        },
      },
    },
    adminOpsController.listUsers
  );

  app.get<{ Params: { id: string } }>(
    "/v1/admin/users/:id",
    {
      preHandler: [authGuard.requirePermission("users:manage")],
      schema: {
        tags: ["Administração"],
        summary: "Retorna ficha administrativa completa de um usuário",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Detalhes do usuário"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    adminOpsController.getUserDetail
  );

  app.patch<{ Params: { id: string } }>(
    "/v1/admin/users/:id/status",
    {
      preHandler: [authGuard.requirePermission("users:manage")],
      schema: {
        tags: ["Administração"],
        summary:
          "Atualiza status da conta (revogando sessões quando suspensa/banida/excluída)",
        security: [{ bearerAuth: [] }],
        body: zodToOpenApi(UpdateUserStatusBodySchema),
        response: {
          200: apiEnvelopeSchema("Status do usuário atualizado"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    adminOpsController.updateUserStatus
  );

  app.patch<{ Params: { id: string } }>(
    "/v1/admin/users/:id/plan",
    {
      preHandler: [authGuard.requirePermission("users:manage")],
      schema: {
        tags: ["Administração"],
        summary: "Atualiza plano da conta (free, vip, administration)",
        security: [{ bearerAuth: [] }],
        body: zodToOpenApi(UpdateUserPlanBodySchema),
        response: {
          200: apiEnvelopeSchema("Plano do usuário atualizado"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    adminOpsController.updateUserPlan
  );

  if (adminEmailController) {
    app.get(
      "/v1/admin/emails/templates",
      {
        preHandler: [authGuard.requirePermission("users:manage")],
        schema: {
          tags: ["Administração"],
          summary:
            "Lista templates de e-mails automáticos editáveis, variáveis dinâmicas e contagem de destinatários",
          security: [{ bearerAuth: [] }],
          response: {
            200: apiEnvelopeSchema("Templates de e-mails automáticos"),
            ...errorResponses(401, 403),
          },
        },
      },
      adminEmailController.listTemplates
    );

    app.put<{ Params: { slug: string } }>(
      "/v1/admin/emails/templates/:slug",
      {
        preHandler: [authGuard.requirePermission("users:manage")],
        schema: {
          tags: ["Administração"],
          summary:
            "Salva alterações de título, HTML/CSS e status de um template de e-mail automático",
          security: [{ bearerAuth: [] }],
          body: zodToOpenApi(UpdateAutomatedEmailBodySchema),
          response: {
            200: apiEnvelopeSchema("Template de e-mail atualizado"),
            ...errorResponses(400, 401, 403, 404),
          },
        },
      },
      adminEmailController.updateTemplate
    );

    app.post<{ Params: { slug: string } }>(
      "/v1/admin/emails/templates/:slug/reset",
      {
        preHandler: [authGuard.requirePermission("users:manage")],
        schema: {
          tags: ["Administração"],
          summary:
            "Restaura o título e HTML/CSS padrão de fábrica do template de e-mail automático",
          security: [{ bearerAuth: [] }],
          response: {
            200: apiEnvelopeSchema("Template de e-mail restaurado"),
            ...errorResponses(401, 403, 404),
          },
        },
      },
      adminEmailController.resetTemplate
    );

    app.post<{ Params: { slug: string } }>(
      "/v1/admin/emails/templates/:slug/test",
      {
        preHandler: [authGuard.requirePermission("users:manage")],
        schema: {
          tags: ["Administração"],
          summary:
            "Envia e-mail de teste sempre para contato@vcguide.com.br usando os dados reais do admin",
          security: [{ bearerAuth: [] }],
          body: zodToOpenApi(SendTestAutomatedEmailBodySchema),
          response: {
            200: apiEnvelopeSchema("E-mail de teste enviado"),
            ...errorResponses(400, 401, 403, 404, 503),
          },
        },
      },
      adminEmailController.sendTestEmail
    );

    app.post<{ Params: { slug: string } }>(
      "/v1/admin/emails/templates/:slug/send",
      {
        preHandler: [authGuard.requirePermission("users:manage")],
        schema: {
          tags: ["Administração"],
          summary:
            "Dispara o e-mail automático personalizado para todos os usuários cadastrados",
          security: [{ bearerAuth: [] }],
          body: zodToOpenApi(SendBroadcastAutomatedEmailBodySchema),
          response: {
            200: apiEnvelopeSchema("Disparo em massa concluído"),
            ...errorResponses(400, 401, 403, 404, 409, 503),
          },
        },
      },
      adminEmailController.sendBroadcast
    );
  }

  /* --- Fashion & Outfits (Privado) --- */
  app.get(
    "/v1/me/outfits",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Moda & Outfits"],
        summary: "Lista outfits criados e salvos pelo usuário autenticado",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Meus outfits"),
          ...errorResponses(401),
        },
      },
    },
    fashionController.listMyOutfits
  );

  app.post(
    "/v1/outfits",
    {
      preHandler: [authGuard.requirePermission("outfits:create")],
      schema: {
        tags: ["Moda & Outfits"],
        summary: "Publica um novo outfit combinando peças das lojas do mapa",
        security: [{ bearerAuth: [] }],
        headers: idempotencyHeaderDoc,
        body: zodToOpenApi(CreateOutfitBodySchema),
        response: {
          201: apiEnvelopeSchema("Outfit criado"),
          ...errorResponses(400, 401, 403, 429),
        },
      },
    },
    fashionController.createOutfit
  );

  app.post<{ Params: { slug: string } }>(
    "/v1/outfits/:slug/vote",
    {
      preHandler: [authGuard.requirePermission("outfits:vote")],
      schema: {
        tags: ["Moda & Outfits"],
        summary: "Alterna curtida em um outfit",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(OutfitSlugParamSchema),
        response: {
          200: apiEnvelopeSchema("Voto alternado"),
          ...errorResponses(400, 401, 403, 404, 429),
        },
      },
    },
    fashionController.toggleVote
  );

  app.put<{ Params: { slug: string } }>(
    "/v1/outfits/:slug/save",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Moda & Outfits"],
        summary: "Salva um outfit nos favoritos do usuário",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(OutfitSlugParamSchema),
        response: {
          200: apiEnvelopeSchema("Outfit salvo"),
          ...errorResponses(400, 401, 404),
        },
      },
    },
    fashionController.saveOutfit
  );

  app.delete<{ Params: { slug: string } }>(
    "/v1/outfits/:slug/save",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Moda & Outfits"],
        summary: "Remove um outfit dos favoritos do usuário",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(OutfitSlugParamSchema),
        response: {
          200: apiEnvelopeSchema("Outfit removido"),
          ...errorResponses(400, 401, 404),
        },
      },
    },
    fashionController.unsaveOutfit
  );

  app.post(
    "/v1/fashion/items",
    {
      preHandler: [authGuard.requirePermission("fashion:submit_item")],
      schema: {
        tags: ["Moda & Outfits"],
        summary: "Sugere uma nova peça de roupa para uma loja do mapa",
        security: [{ bearerAuth: [] }],
        body: zodToOpenApi(SubmitStoreItemBodySchema),
        response: {
          201: apiEnvelopeSchema("Peça sugerida"),
          ...errorResponses(400, 401, 403, 404, 429),
        },
      },
    },
    fashionController.submitStoreItem
  );

  app.get(
    "/v1/admin/fashion/items",
    {
      preHandler: [authGuard.requirePermission("fashion:moderate")],
      schema: {
        tags: ["Moderação"],
        summary: "Lista peças de lojas pendentes ou revisadas para moderação",
        security: [{ bearerAuth: [] }],
        querystring: zodToOpenApi(ModerationFashionQuerySchema),
        response: {
          200: apiEnvelopeSchema("Fila de peças de lojas"),
          ...errorResponses(400, 401, 403),
        },
      },
    },
    fashionController.listModerationStoreItems
  );

  app.post<{ Params: { id: string } }>(
    "/v1/admin/fashion/items/:id/review",
    {
      preHandler: [authGuard.requirePermission("fashion:moderate")],
      schema: {
        tags: ["Moderação"],
        summary: "Aprova ou rejeita uma peça de loja sugerida pela comunidade",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(FashionItemIdParamSchema),
        body: zodToOpenApi(ReviewFashionItemBodySchema),
        response: {
          200: apiEnvelopeSchema("Peça revisada"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    fashionController.reviewStoreItem
  );

  app.patch<{ Params: { id: string } }>(
    "/v1/admin/fashion/items/:id",
    {
      preHandler: [authGuard.requirePermission("fashion:moderate")],
      schema: {
        tags: ["Moderação"],
        summary: "Edita todos os campos e imagem de uma peça de loja",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(FashionItemIdParamSchema),
        body: zodToOpenApi(UpdateAdminStoreItemBodySchema),
        response: {
          200: apiEnvelopeSchema("Peça atualizada"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    fashionController.updateAdminStoreItem
  );

  app.delete<{ Params: { id: string } }>(
    "/v1/admin/fashion/items/:id",
    {
      preHandler: [authGuard.requirePermission("fashion:moderate")],
      schema: {
        tags: ["Moderação"],
        summary: "Remove uma peça de loja",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(FashionItemIdParamSchema),
        response: {
          200: apiEnvelopeSchema("Peça removida"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    fashionController.deleteAdminStoreItem
  );

  app.get(
    "/v1/admin/outfits",
    {
      preHandler: [authGuard.requirePermission("outfits:moderate")],
      schema: {
        tags: ["Moderação"],
        summary: "Lista outfits pendentes ou revisados para moderação",
        security: [{ bearerAuth: [] }],
        querystring: zodToOpenApi(ModerationFashionQuerySchema),
        response: {
          200: apiEnvelopeSchema("Fila de outfits"),
          ...errorResponses(400, 401, 403),
        },
      },
    },
    fashionController.listModerationOutfits
  );

  app.post<{ Params: { id: string } }>(
    "/v1/admin/outfits/:id/review",
    {
      preHandler: [authGuard.requirePermission("outfits:moderate")],
      schema: {
        tags: ["Moderação"],
        summary: "Aprova ou rejeita um outfit enviado pela comunidade",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(FashionItemIdParamSchema),
        body: zodToOpenApi(ReviewFashionItemBodySchema),
        response: {
          200: apiEnvelopeSchema("Outfit revisado"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    fashionController.reviewOutfit
  );

  app.patch<{ Params: { id: string } }>(
    "/v1/admin/outfits/:id",
    {
      preHandler: [authGuard.requirePermission("outfits:moderate")],
      schema: {
        tags: ["Moderação"],
        summary: "Edita imagens (até 5), vídeo, legendas, textos e status de um outfit",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(FashionItemIdParamSchema),
        body: zodToOpenApi(UpdateAdminOutfitBodySchema),
        response: {
          200: apiEnvelopeSchema("Outfit atualizado"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    fashionController.updateAdminOutfit
  );

  app.delete<{ Params: { id: string } }>(
    "/v1/admin/outfits/:id",
    {
      preHandler: [authGuard.requirePermission("outfits:moderate")],
      schema: {
        tags: ["Moderação"],
        summary: "Remove um outfit do catálogo",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(FashionItemIdParamSchema),
        response: {
          200: apiEnvelopeSchema("Outfit removido"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    fashionController.deleteAdminOutfit
  );

  /* --- Vehicles & Garage (Privado) --- */
  app.post(
    "/v1/vehicles",
    {
      preHandler: [authGuard.requirePermission("vehicles:submit")],
      schema: {
        tags: ["Veículos & Garagem"],
        summary: "Envia um veículo para o catálogo de Leonida (auto-aprovado para equipe)",
        security: [{ bearerAuth: [] }],
        headers: idempotencyHeaderDoc,
        body: zodToOpenApi(SubmitVehicleBodySchema),
        response: {
          201: apiEnvelopeSchema("Veículo enviado"),
          ...errorResponses(400, 401, 403, 404, 429),
        },
      },
    },
    vehicleController.submitVehicle
  );

  app.get(
    "/v1/admin/vehicles",
    {
      preHandler: [authGuard.requirePermission("vehicles:moderate")],
      schema: {
        tags: ["Moderação"],
        summary: "Lista veículos pendentes ou revisados para moderação",
        security: [{ bearerAuth: [] }],
        querystring: zodToOpenApi(ModerationVehicleQuerySchema),
        response: {
          200: apiEnvelopeSchema("Fila de veículos"),
          ...errorResponses(400, 401, 403),
        },
      },
    },
    vehicleController.listModerationVehicles
  );

  app.post<{ Params: { id: string } }>(
    "/v1/admin/vehicles/:id/review",
    {
      preHandler: [authGuard.requirePermission("vehicles:moderate")],
      schema: {
        tags: ["Moderação"],
        summary: "Aprova ou rejeita um veículo enviado pela comunidade",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(VehicleModerationIdParamSchema),
        body: zodToOpenApi(ReviewVehicleBodySchema),
        response: {
          200: apiEnvelopeSchema("Veículo revisado"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    vehicleController.reviewVehicle
  );

  app.patch<{ Params: { id: string } }>(
    "/v1/admin/vehicles/:id",
    {
      preHandler: [authGuard.requirePermission("vehicles:moderate")],
      schema: {
        tags: ["Moderação"],
        summary: "Edita imagens (até 5), vídeo, ficha técnica, textos e status de um veículo",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(VehicleModerationIdParamSchema),
        body: zodToOpenApi(UpdateAdminVehicleBodySchema),
        response: {
          200: apiEnvelopeSchema("Veículo atualizado"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    vehicleController.updateAdminVehicle
  );

  app.delete<{ Params: { id: string } }>(
    "/v1/admin/vehicles/:id",
    {
      preHandler: [authGuard.requirePermission("vehicles:moderate")],
      schema: {
        tags: ["Moderação"],
        summary: "Remove um veículo do catálogo",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(VehicleModerationIdParamSchema),
        response: {
          200: apiEnvelopeSchema("Veículo removido"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    vehicleController.deleteAdminVehicle
  );
  app.post<{ Params: { slug: string } }>(
    "/v1/vehicles/:slug/vote",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Veículos & Garagem"],
        summary: "Alterna curtida (Gostei) em um veículo do catálogo",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(VehicleSlugParamSchema),
        response: {
          200: apiEnvelopeSchema("Curtida atualizada"),
          ...errorResponses(400, 401, 404),
        },
      },
    },
    vehicleController.toggleVote
  );

  app.get(
    "/v1/me/garage",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Veículos & Garagem"],
        summary: "Lista os veículos salvos na garagem pessoal do usuário",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Garagem carregada"),
          ...errorResponses(401),
        },
      },
    },
    vehicleController.listGarage
  );

  app.put<{ Params: { vehicleId: string } }>(
    "/v1/garage/:vehicleId",
    {
      preHandler: [authGuard.requirePermission("vehicles:track")],
      schema: {
        tags: ["Veículos & Garagem"],
        summary: "Marca um veículo na garagem pessoal",
        security: [{ bearerAuth: [] }],
        headers: idempotencyHeaderDoc,
        params: zodToOpenApi(GarageVehicleIdParamSchema),
        body: zodToOpenApi(AddGarageBodySchema),
        response: {
          200: apiEnvelopeSchema("Veículo salvo na garagem"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    vehicleController.addToGarage
  );

  app.delete<{ Params: { vehicleId: string } }>(
    "/v1/garage/:vehicleId",
    {
      preHandler: [authGuard.requirePermission("vehicles:track")],
      schema: {
        tags: ["Veículos & Garagem"],
        summary: "Remove um veículo da garagem pessoal",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(GarageVehicleIdParamSchema),
        response: {
          200: apiEnvelopeSchema("Veículo removido da garagem"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    vehicleController.removeFromGarage
  );

  /* --- Easter Eggs & Progress (Privado) --- */
  app.post<{ Params: { slug: string } }>(
    "/v1/easter-eggs/:slug/vote",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Easter Eggs & Guias"],
        summary: "Alterna curtida (Gostei) em um guia de Easter Egg",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(EasterEggSlugParamSchema),
        response: {
          200: apiEnvelopeSchema("Curtida atualizada"),
          ...errorResponses(400, 401, 404),
        },
      },
    },
    easterEggController.toggleVote
  );

  app.get(
    "/v1/me/easter-eggs",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Easter Eggs & Guias"],
        summary: "Lista os passos de Easter Eggs concluídos pelo usuário",
        security: [{ bearerAuth: [] }],
        response: {
          200: apiEnvelopeSchema("Progresso nos guias"),
          ...errorResponses(401),
        },
      },
    },
    easterEggController.listMyProgress
  );

  app.put<{ Params: { guideId: string; stepId: string } }>(
    "/v1/easter-eggs/:guideId/steps/:stepId",
    {
      preHandler: [authGuard.requirePermission("easter_eggs:track")],
      schema: {
        tags: ["Easter Eggs & Guias"],
        summary: "Marca um passo específico de guia como concluído",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(EasterEggStepParamsSchema),
        response: {
          200: apiEnvelopeSchema("Passo concluído"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    easterEggController.markStepCompleted
  );

  app.delete<{ Params: { guideId: string; stepId: string } }>(
    "/v1/easter-eggs/:guideId/steps/:stepId",
    {
      preHandler: [authGuard.requirePermission("easter_eggs:track")],
      schema: {
        tags: ["Easter Eggs & Guias"],
        summary: "Desmarca um passo de guia concluído",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(EasterEggStepParamsSchema),
        response: {
          200: apiEnvelopeSchema("Passo desmarcado"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    easterEggController.unmarkStepCompleted
  );

  app.post<{ Params: { guideId: string } }>(
    "/v1/easter-eggs/:guideId/steps",
    {
      preHandler: [authGuard.requirePermission("easter_eggs:submit_step")],
      schema: {
        tags: ["Easter Eggs & Guias"],
        summary: "Adiciona ou sugere um novo passo em um guia de Easter Egg",
        security: [{ bearerAuth: [] }],
        headers: idempotencyHeaderDoc,
        params: zodToOpenApi(EasterEggGuideIdParamSchema),
        body: zodToOpenApi(SubmitEasterEggStepBodySchema),
        response: {
          201: apiEnvelopeSchema("Passo adicionado"),
          ...errorResponses(400, 401, 403, 404, 429),
        },
      },
    },
    easterEggController.submitStep
  );

  app.post(
    "/v1/easter-eggs",
    {
      preHandler: [authGuard.requirePermission("easter_eggs:submit")],
      schema: {
        tags: ["Easter Eggs & Guias"],
        summary: "Envia um guia completo de Easter Egg com passo a passo",
        security: [{ bearerAuth: [] }],
        headers: idempotencyHeaderDoc,
        body: zodToOpenApi(SubmitEasterEggGuideBodySchema),
        response: {
          201: apiEnvelopeSchema("Easter Egg enviado"),
          ...errorResponses(400, 401, 403, 404, 429),
        },
      },
    },
    easterEggController.submitGuide
  );

  app.get(
    "/v1/admin/easter-eggs",
    {
      preHandler: [authGuard.requirePermission("easter_eggs:moderate")],
      schema: {
        tags: ["Moderação"],
        summary: "Lista guias de Easter Eggs pendentes ou revisados para moderação",
        security: [{ bearerAuth: [] }],
        querystring: zodToOpenApi(ModerationEasterEggQuerySchema),
        response: {
          200: apiEnvelopeSchema("Fila de Easter Eggs"),
          ...errorResponses(400, 401, 403),
        },
      },
    },
    easterEggController.listModerationGuides
  );

  app.post<{ Params: { id: string } }>(
    "/v1/admin/easter-eggs/:id/review",
    {
      preHandler: [authGuard.requirePermission("easter_eggs:moderate")],
      schema: {
        tags: ["Moderação"],
        summary: "Aprova ou rejeita um guia de Easter Egg enviado pela comunidade",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(EasterEggModerationIdParamSchema),
        body: zodToOpenApi(ReviewEasterEggGuideBodySchema),
        response: {
          200: apiEnvelopeSchema("Easter Egg revisado"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    easterEggController.reviewGuide
  );

  app.patch<{ Params: { id: string } }>(
    "/v1/admin/easter-eggs/:id",
    {
      preHandler: [authGuard.requirePermission("easter_eggs:moderate")],
      schema: {
        tags: ["Moderação"],
        summary: "Edita imagens (até 5), vídeo, textos, passos e status de um guia de Easter Egg",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(EasterEggModerationIdParamSchema),
        body: zodToOpenApi(UpdateAdminEasterEggBodySchema),
        response: {
          200: apiEnvelopeSchema("Easter Egg atualizado"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    easterEggController.updateAdminGuide
  );

  app.delete<{ Params: { id: string } }>(
    "/v1/admin/easter-eggs/:id",
    {
      preHandler: [authGuard.requirePermission("easter_eggs:moderate")],
      schema: {
        tags: ["Moderação"],
        summary: "Remove um guia de Easter Egg do catálogo",
        security: [{ bearerAuth: [] }],
        params: zodToOpenApi(EasterEggModerationIdParamSchema),
        response: {
          200: apiEnvelopeSchema("Easter Egg removido"),
          ...errorResponses(400, 401, 403, 404),
        },
      },
    },
    easterEggController.deleteAdminGuide
  );

  if (progressController) {
    app.get(
      "/v1/saves",
      {
        preHandler: [authGuard.requireAuth],
        schema: {
          tags: ["Progresso 100% & Nuvem"],
          summary: "Lista os slots de save do usuário autenticado",
          security: [{ bearerAuth: [] }],
          response: {
            200: apiEnvelopeSchema("Slots de save"),
            ...errorResponses(401),
          },
        },
      },
      progressController.listSaveSlots
    );

    app.post(
      "/v1/saves",
      {
        preHandler: [authGuard.requireAuth],
        schema: {
          tags: ["Progresso 100% & Nuvem"],
          summary: "Cria um novo slot de save para acompanhar outro playthrough",
          security: [{ bearerAuth: [] }],
          body: zodToOpenApi(CreateSaveSlotBodySchema),
          response: {
            201: apiEnvelopeSchema("Save slot criado"),
            ...errorResponses(400, 401),
          },
        },
      },
      progressController.createSaveSlot
    );

    app.patch<{ Params: { id: string } }>(
      "/v1/saves/:id",
      {
        preHandler: [authGuard.requireAuth],
        schema: {
          tags: ["Progresso 100% & Nuvem"],
          summary: "Atualiza nome, visibilidade pública ou save padrão",
          security: [{ bearerAuth: [] }],
          params: zodToOpenApi(SaveSlotIdParamSchema),
          body: zodToOpenApi(UpdateSaveSlotBodySchema),
          response: {
            200: apiEnvelopeSchema("Save slot atualizado"),
            ...errorResponses(400, 401, 404),
          },
        },
      },
      progressController.updateSaveSlot
    );

    app.delete<{ Params: { id: string } }>(
      "/v1/saves/:id",
      {
        preHandler: [authGuard.requireAuth],
        schema: {
          tags: ["Progresso 100% & Nuvem"],
          summary: "Remove um slot de save secundário",
          security: [{ bearerAuth: [] }],
          params: zodToOpenApi(SaveSlotIdParamSchema),
          response: {
            200: apiEnvelopeSchema("Save slot removido"),
            ...errorResponses(400, 401, 404),
          },
        },
      },
      progressController.deleteSaveSlot
    );

    app.get(
      "/v1/progress/me",
      {
        preHandler: [authGuard.requireAuth],
        schema: {
          tags: ["Progresso 100% & Nuvem"],
          summary: "Carrega todo o progresso 100%, fauna, troféus e desafios do save ativo",
          security: [{ bearerAuth: [] }],
          querystring: zodToOpenApi(ProgressQuerySchema),
          response: {
            200: apiEnvelopeSchema("Progresso do jogador"),
            ...errorResponses(400, 401, 404),
          },
        },
      },
      progressController.getUserProgress
    );

    app.put(
      "/v1/progress/entry",
      {
        preHandler: [authGuard.requireAuth],
        schema: {
          tags: ["Progresso 100% & Nuvem"],
          summary: "Marca ou atualiza um item de progresso 100%, fauna, troféu ou desafio",
          security: [{ bearerAuth: [] }],
          body: zodToOpenApi(UpsertProgressEntryBodySchema),
          response: {
            200: apiEnvelopeSchema("Progresso atualizado"),
            ...errorResponses(400, 401, 404),
          },
        },
      },
      progressController.upsertEntry
    );

    app.post(
      "/v1/progress/sync",
      {
        preHandler: [authGuard.requireAuth],
        schema: {
          tags: ["Progresso 100% & Nuvem"],
          summary: "Sincroniza em lote o progresso local com a nuvem de forma idempotente",
          security: [{ bearerAuth: [] }],
          body: zodToOpenApi(SyncProgressBodySchema),
          response: {
            200: apiEnvelopeSchema("Progresso sincronizado"),
            ...errorResponses(400, 401, 404),
          },
        },
      },
      progressController.syncProgress
    );
  }
}
