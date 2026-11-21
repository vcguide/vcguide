import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import type { EnvConfig } from "./config/EnvConfig.js";
import { ConfigRegistry } from "./config/ConfigRegistry.js";
import { AppError, InternalServerError } from "./domain/errors/AppError.js";
import { ErrorAuditor } from "./domain/errors/ErrorAuditor.js";
import type {
  AuthenticatedUser,
  ICacheService,
  IConfigProvider,
  IDatabaseClient,
  IErrorAuditor,
  ITokenVerifier,
} from "./domain/interfaces/index.js";
import { PostgresDatabase } from "./infrastructure/database/PostgresDatabase.js";
import { RedisCacheService } from "./infrastructure/cache/RedisCacheService.js";
import { HealthRepository } from "./repositories/HealthRepository.js";
import { HealthService } from "./services/HealthService.js";
import { PublicCatalogService } from "./services/PublicCatalogService.js";
import { AuthGuard } from "./presentation/http/middlewares/AuthGuard.js";
import { PublicSystemController } from "./presentation/http/controllers/PublicSystemController.js";
import { PrivateSystemController } from "./presentation/http/controllers/PrivateSystemController.js";
import { registerPublicRoutes } from "./presentation/http/routes/publicRoutes.js";
import { registerPrivateRoutes } from "./presentation/http/routes/privateRoutes.js";

class DefaultTokenVerifier implements ITokenVerifier {
  public async verifyRequest(): Promise<AuthenticatedUser | null> {
    /* Phase 1 wires Better Auth session & Bearer validation here. */
    return null;
  }
}

export interface AppBuilderDependencies {
  env: EnvConfig;
  configProvider?: IConfigProvider;
  database?: IDatabaseClient;
  cache?: ICacheService;
  errorAuditor?: IErrorAuditor;
  tokenVerifier?: ITokenVerifier;
}

export interface BuiltApp {
  app: FastifyInstance;
  database: IDatabaseClient;
  cache: ICacheService;
  configProvider: IConfigProvider;
}

/**
 * Dependency-injected Fastify builder enforcing POO, SOLID, Swagger OpenAPI,
 * strict public/private boundaries, and RFC 9457 global error handling.
 */
export class FastifyAppBuilder {
  private readonly deps: AppBuilderDependencies;

  constructor(deps: AppBuilderDependencies) {
    this.deps = deps;
  }

  public async build(): Promise<BuiltApp> {
    const { env } = this.deps;
    const configProvider =
      this.deps.configProvider ?? new ConfigRegistry(env.values.CONFIG_DIR);
    const appConfig = configProvider.getAppConfig();

    const database =
      this.deps.database ?? new PostgresDatabase(env.values.DATABASE_URL);
    const cache = this.deps.cache ?? new RedisCacheService(env.values.REDIS_URL);
    const errorAuditor =
      this.deps.errorAuditor ??
      new ErrorAuditor(
        database instanceof PostgresDatabase ? database : undefined
      );
    const tokenVerifier = this.deps.tokenVerifier ?? new DefaultTokenVerifier();

    const app = Fastify({
      logger: env.values.NODE_ENV !== "test",
      trustProxy: true,
    });

    await app.register(helmet, { contentSecurityPolicy: false });
    await app.register(cors, {
      origin: env.corsOrigins,
      credentials: true,
    });
    await app.register(rateLimit, {
      max: appConfig.rateLimits.publicMaxRequests,
      timeWindow: appConfig.rateLimits.publicWindowSeconds * 1000,
    });

    await app.register(swagger, {
      openapi: {
        info: {
          title: `${appConfig.brand.name} — REST API`,
          description: appConfig.brand.tagline,
          version: appConfig.version,
        },
        components: {
          securitySchemes: {
            bearerAuth: {
              type: "http",
              scheme: "bearer",
            },
          },
        },
      },
    });
    await app.register(swaggerUi, {
      routePrefix: "/docs",
    });

    app.setErrorHandler(async (error, request, reply) => {
      if (error instanceof AppError) {
        const problem = error.toProblemDetails(request.url, "handled");
        return reply
          .code(error.statusCode)
          .type("application/problem+json")
          .send(problem);
      }

      const incidentId = await errorAuditor.logError(error, {
        userId: request.authUser?.id ?? null,
        requestUrl: request.url,
        method: request.method,
        statusCode: 500,
        code: "INTERNAL_ERROR",
      });

      const internal = new InternalServerError();
      return reply
        .code(500)
        .type("application/problem+json")
        .send(internal.toProblemDetails(request.url, incidentId));
    });

    const healthRepo = new HealthRepository(database, cache);
    const healthService = new HealthService(healthRepo);
    const publicCatalogService = new PublicCatalogService(configProvider, cache);
    const authGuard = new AuthGuard(tokenVerifier);

    const publicController = new PublicSystemController(
      healthService,
      publicCatalogService
    );
    const privateController = new PrivateSystemController();

    registerPublicRoutes(app, publicController);
    registerPrivateRoutes(app, authGuard, privateController);

    return { app, database, cache, configProvider };
  }
}
