import type { FastifyInstance } from "fastify";
import type { AuthGuard } from "../middlewares/AuthGuard.js";
import type { PrivateSystemController } from "../controllers/PrivateSystemController.js";

export function registerPrivateRoutes(
  app: FastifyInstance,
  authGuard: AuthGuard,
  controller: PrivateSystemController
): void {
  app.get(
    "/v1/me",
    {
      preHandler: [authGuard.requireAuth],
      schema: {
        tags: ["Privado"],
        summary: "Retorna o perfil mínimo do usuário autenticado",
        security: [{ bearerAuth: [] }],
      },
    },
    controller.getMe
  );
}
