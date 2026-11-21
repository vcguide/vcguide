import type { FastifyInstance } from "fastify";
import type { AuthController } from "../controllers/AuthController.js";
import type { PrivateSystemController } from "../controllers/PrivateSystemController.js";
import type { RoleController } from "../controllers/RoleController.js";
import type { AuthGuard } from "../middlewares/AuthGuard.js";

export function registerPrivateRoutes(
  app: FastifyInstance,
  authGuard: AuthGuard,
  privateController: PrivateSystemController,
  authController: AuthController,
  roleController: RoleController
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
      preHandler: [authGuard.requireRoles(["admin", "owner"])],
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
      preHandler: [authGuard.requireRoles(["admin", "owner"])],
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
      preHandler: [authGuard.requireRoles(["admin", "owner"])],
      schema: {
        tags: ["Administração"],
        summary: "Atribui cargo a um usuário com trilha de auditoria",
        security: [{ bearerAuth: [] }],
      },
    },
    roleController.assignToUser
  );
}
