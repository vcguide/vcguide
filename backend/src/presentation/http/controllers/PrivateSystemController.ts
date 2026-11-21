import type { FastifyReply, FastifyRequest } from "fastify";
import { UnauthorizedError } from "../../../domain/errors/AppError.js";

export class PrivateSystemController {
  public getMe = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.authUser) {
      throw new UnauthorizedError();
    }

    return reply.code(200).send({
      user: {
        id: request.authUser.id,
        role: request.authUser.role,
        name: request.authUser.name ?? null,
      },
      timestamp: Date.now(),
    });
  };
}
