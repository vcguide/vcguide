import Fastify, { type FastifyInstance } from "fastify";
import compress from "@fastify/compress";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import fastifyJwt from "@fastify/jwt";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import type { EnvConfig } from "./config/EnvConfig.js";
import { ConfigRegistry } from "./config/ConfigRegistry.js";
import {
  AppError,
  InternalServerError,
  NotFoundError,
  RateLimitError,
  ValidationError,
} from "./domain/errors/AppError.js";
import { ErrorAuditor } from "./domain/errors/ErrorAuditor.js";
import type {
  IAdminOpsRepository,
  ICacheService,
  ICheatRepository,
  IChecklistRepository,
  ICommunityRepository,
  IConfigProvider,
  IDatabaseClient,
  IErrorAuditor,
  IErrorLogRepository,
  IPinRepository,
  IRoleRepository,
  ISessionRepository,
  ITelemetryRepository,
  ITokenVerifier,
  ITranslationService,
  IUserRepository,
} from "./domain/interfaces/index.js";
import { PostgresDatabase } from "./infrastructure/database/PostgresDatabase.js";
import { DatabaseInitializer } from "./infrastructure/database/DatabaseInitializer.js";
import { RedisCacheService } from "./infrastructure/cache/RedisCacheService.js";
import { AdminOpsRepository } from "./repositories/AdminOpsRepository.js";
import { CheatRepository } from "./repositories/CheatRepository.js";
import { ChecklistRepository } from "./repositories/ChecklistRepository.js";
import { CommunityRepository } from "./repositories/CommunityRepository.js";
import { ErrorLogRepository } from "./repositories/ErrorLogRepository.js";
import { HealthRepository } from "./repositories/HealthRepository.js";
import { PinRepository } from "./repositories/PinRepository.js";
import { RoleRepository } from "./repositories/RoleRepository.js";
import { SessionRepository } from "./repositories/SessionRepository.js";
import { TelemetryRepository } from "./repositories/TelemetryRepository.js";
import { UserRepository } from "./repositories/UserRepository.js";
import { AdminOpsService } from "./services/AdminOpsService.js";
import { AuthService } from "./services/AuthService.js";
import { CheatService } from "./services/CheatService.js";
import { ChecklistService } from "./services/ChecklistService.js";
import { CommunityService } from "./services/CommunityService.js";
import { GeoIpResolver } from "./services/GeoIpResolver.js";
import { HealthService } from "./services/HealthService.js";
import { PinService } from "./services/PinService.js";
import { PublicCatalogService } from "./services/PublicCatalogService.js";
import { RoleService } from "./services/RoleService.js";
import { TelemetryService } from "./services/TelemetryService.js";
import { TranslationService } from "./shared/translations/TranslationService.js";
import { AuthGuard } from "./presentation/http/middlewares/AuthGuard.js";
import { AdminOpsController } from "./presentation/http/controllers/AdminOpsController.js";
import { AuthController } from "./presentation/http/controllers/AuthController.js";
import { CheatController } from "./presentation/http/controllers/CheatController.js";
import { ChecklistController } from "./presentation/http/controllers/ChecklistController.js";
import { CommunityController } from "./presentation/http/controllers/CommunityController.js";
import { PrivateSystemController } from "./presentation/http/controllers/PrivateSystemController.js";
import { PublicMapController } from "./presentation/http/controllers/PublicMapController.js";
import { PublicSystemController } from "./presentation/http/controllers/PublicSystemController.js";
import { RoleController } from "./presentation/http/controllers/RoleController.js";
import { TelemetryController } from "./presentation/http/controllers/TelemetryController.js";
import { registerPublicRoutes } from "./presentation/http/routes/publicRoutes.js";
import { registerPrivateRoutes } from "./presentation/http/routes/privateRoutes.js";

export interface AppBuilderDependencies {
  env: EnvConfig;
  configProvider?: IConfigProvider;
  translator?: ITranslationService;
  database?: IDatabaseClient;
  cache?: ICacheService;
  errorAuditor?: IErrorAuditor;
  errorLogRepo?: IErrorLogRepository;
  adminOpsRepo?: IAdminOpsRepository;
  userRepo?: IUserRepository;
  sessionRepo?: ISessionRepository;
  roleRepo?: IRoleRepository;
  pinRepo?: IPinRepository;
  checklistRepo?: IChecklistRepository;
  cheatRepo?: ICheatRepository;
  communityRepo?: ICommunityRepository;
  telemetryRepo?: ITelemetryRepository;
  tokenVerifier?: ITokenVerifier;
}

export interface BuiltApp {
  app: FastifyInstance;
  database: IDatabaseClient;
  cache: ICacheService;
  configProvider: IConfigProvider;
  translator: ITranslationService;
  initializeDatabase: () => Promise<void>;
  pruneExpiredTelemetry: () => Promise<{
    deletedAnalytics: number;
    deletedApiLogs: number;
  }>;
}

/**
 * Dependency-injected Fastify builder enforcing POO, SOLID, Swagger OpenAPI,
 * JSON-only Translations, JWT/Redis Session Auth, and RFC 9457 global errors.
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
    const translator =
      this.deps.translator ??
      new TranslationService(configProvider.getConfigDir(), appConfig.locale);

    const database =
      this.deps.database ?? new PostgresDatabase(env.values.DATABASE_URL);
    const cache = this.deps.cache ?? new RedisCacheService(env.values.REDIS_URL);

    const pgDb = database instanceof PostgresDatabase ? database : undefined;
    const errorLogRepo =
      this.deps.errorLogRepo ?? (pgDb ? new ErrorLogRepository(pgDb) : undefined);
    const errorAuditor = this.deps.errorAuditor ?? new ErrorAuditor(errorLogRepo);

    const app = Fastify({
      logger: env.values.NODE_ENV !== "test",
      trustProxy: true,
      bodyLimit: 2 * 1024 * 1024,
    });

    await app.register(compress, { global: true });
    await app.register(helmet, { contentSecurityPolicy: false });
    await app.register(cors, {
      origin: env.corsOrigins,
      credentials: true,
    });
    await app.register(rateLimit, {
      max: appConfig.rateLimits.publicMaxRequests,
      timeWindow: appConfig.rateLimits.publicWindowSeconds * 1000,
    });
    await app.register(fastifyJwt, {
      secret: env.values.JWT_SECRET,
    });

    if (env.values.ENABLE_SWAGGER) {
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
                bearerFormat: "JWT",
              },
            },
          },
        },
      });
      await app.register(swaggerUi, {
        routePrefix: "/docs",
      });
    }

    app.setNotFoundHandler(async (request, reply) => {
      const langHeader =
        (request.headers["x-language"] as string | undefined) ??
        request.headers["accept-language"];
      const lang = translator.resolveLanguage(langHeader);
      const notFound = new NotFoundError();
      return reply
        .code(404)
        .type("application/problem+json")
        .send(notFound.toProblemDetails(request.url, translator, lang));
    });

    app.setErrorHandler(async (error, request, reply) => {
      const langHeader =
        (request.headers["x-language"] as string | undefined) ??
        request.headers["accept-language"];
      const lang = translator.resolveLanguage(langHeader);

      if (error instanceof AppError) {
        let auditedIncidentId: string | undefined;
        if (error.statusCode >= 500) {
          auditedIncidentId = await errorAuditor.logError(error, {
            userId: request.authUser?.id ?? null,
            requestUrl: request.url,
            method: request.method,
            statusCode: error.statusCode,
            code: error.code,
          });
        }
        const problem = error.toProblemDetails(
          request.url,
          translator,
          lang,
          auditedIncidentId
        );
        return reply
          .code(error.statusCode)
          .type("application/problem+json")
          .send(problem);
      }

      const fastifyStatus =
        typeof (error as { statusCode?: unknown }).statusCode === "number"
          ? ((error as { statusCode: number }).statusCode)
          : undefined;

      if (fastifyStatus !== undefined && fastifyStatus >= 400 && fastifyStatus < 500) {
        if (fastifyStatus === 429) {
          const rl = new RateLimitError();
          return reply
            .code(429)
            .type("application/problem+json")
            .send(rl.toProblemDetails(request.url, translator, lang));
        }

        const errMessage =
          error instanceof Error ? error.message : "Requisição inválida.";
        const validation = new ValidationError(errMessage);
        const problem = {
          ...validation.toProblemDetails(request.url, translator, lang),
          status: fastifyStatus,
          detail: errMessage,
        };
        return reply
          .code(fastifyStatus)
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
        .send(internal.toProblemDetails(request.url, translator, lang, incidentId));
    });

    if (
      !pgDb &&
      (!this.deps.userRepo ||
        !this.deps.sessionRepo ||
        !this.deps.roleRepo ||
        !this.deps.pinRepo ||
        !this.deps.checklistRepo)
    ) {
      throw new Error(
        "Custom database implementations require userRepo, sessionRepo, roleRepo, pinRepo, and checklistRepo dependencies."
      );
    }

    const userRepo = this.deps.userRepo ?? new UserRepository(pgDb!);
    const sessionRepo = this.deps.sessionRepo ?? new SessionRepository(pgDb!);
    const roleRepo = this.deps.roleRepo ?? new RoleRepository(pgDb!);
    const pinRepo = this.deps.pinRepo ?? new PinRepository(pgDb!);
    const checklistRepo =
      this.deps.checklistRepo ?? new ChecklistRepository(pgDb!);
    const cheatRepo =
      this.deps.cheatRepo ??
      (pgDb
        ? new CheatRepository(pgDb)
        : {
          listAll: async () =>
            configProvider.getCheatsSeedConfig().cheats.map((c, idx) => ({
              id: idx + 1,
              slug: c.slug,
              titlePt: c.titlePt,
              effectPt: c.effectPt,
              category: c.category,
              codePs5: c.codePs5 ?? null,
              codeXbox: c.codeXbox ?? null,
              codePc: c.codePc ?? null,
              phoneNumber: c.phoneNumber ?? null,
              verified: c.verified ?? false,
              createdAt: Date.now(),
              updatedAt: Date.now(),
            })),
        });
    const communityRepo =
      this.deps.communityRepo ??
      (pgDb
        ? new CommunityRepository(pgDb)
        : {
          createVideoWithSubmission: async (input) => ({
            video: {
              id: 999,
              provider: input.provider,
              videoId: input.videoId,
              originalUrl: input.originalUrl,
              startSeconds: input.startSeconds,
              titlePt: input.titlePt,
              creatorName: input.creatorName,
              creatorChannelUrl: input.creatorChannelUrl,
              thumbnailUrl: input.thumbnailUrl,
              votesCount: 1,
            },
            submissionId: 1,
            status: input.status,
          }),
          createPhotoSubmission: async (input) => ({
            submissionId: 2,
            status: input.status,
            kind: input.kind,
            photoUrl: input.photoUrl,
          }),
          createNewPinSubmission: async () => ({
            submissionId: 3,
            status: "pending",
          }),
          incrementVideoVotes: async (videoId) => ({
            videoId,
            pinSlug: "gps-ammu-nation-1",
            votesCount: 2,
          }),
          listSubmissions: async () => [],
          reviewSubmission: async () => null,
          getPublicUserProfile: async (username) => ({
            id: 1,
            username: username.replace(/^@+/, ""),
            displayName: username,
            avatarUrl: null,
            plan: "free",
            createdAt: Date.now(),
            role: {
              code: "member",
              namePt: "Membro",
              prefix: "",
              colorHex: "#94a3b8",
            },
            stats: {
              foundPinsCount: 3,
              totalPinsCount: 2836,
              completionPercent: 0.1,
              approvedPhotosCount: 1,
              approvedVideosCount: 1,
            },
            recentContributions: [],
          }),
        });

    const telemetryRepo: ITelemetryRepository =
      this.deps.telemetryRepo ??
      (pgDb
        ? new TelemetryRepository(pgDb)
        : {
          insertEventsBatch: async (events) => events.length,
          insertApiRequestLog: async () => { },
        });
    const telemetryService = new TelemetryService(telemetryRepo);

    /* Global REST API Observability Hook: X-API-Version + non-blocking latency/status logging */
    app.addHook("onSend", async (_request, reply, payload) => {
      reply.header("X-API-Version", "1.0");
      return payload;
    });
    app.addHook("onResponse", async (request, reply) => {
      const route = request.routeOptions?.url ?? request.url.split("?")[0] ?? "/";
      if (!route.startsWith("/v1/") || route === "/v1/public/telemetry/events") {
        return;
      }
      telemetryService.recordApiRequestNonBlocking({
        method: request.method,
        route: route.slice(0, 200),
        statusCode: reply.statusCode,
        latencyMs: Math.max(0, Math.round(reply.elapsedTime)),
        userId: request.authUser?.id ?? null,
        ip: request.ip ?? null,
        countryCode:
          ((request.headers["cf-ipcountry"] as string | undefined) ??
            (request.headers["x-geo-country"] as string | undefined) ??
            null)
            ?.slice(0, 8) ?? null,
        createdAt: Date.now(),
      });
    });

    const authService = new AuthService({
      userRepo,
      sessionRepo,
      roleRepo,
      cache,
      jwtSigner: {
        sign: (payload, expiresInSeconds) =>
          app.jwt.sign(payload, { expiresIn: expiresInSeconds }),
      },
      defaultVersion: env.values.APP_VERSION,
      defaultHours: env.values.JWT_EXPIRES_HOURS_DEFAULT,
      fastHours: env.values.JWT_EXPIRES_HOURS_FAST,
    });

    const tokenVerifier: ITokenVerifier = this.deps.tokenVerifier ?? {
      verifyRequest: async (authorizationHeader?: string) => {
        if (!authorizationHeader || !authorizationHeader.startsWith("Bearer ")) {
          return null;
        }
        const token = authorizationHeader.slice(7).trim();
        if (!token) return null;

        try {
          const decoded = app.jwt.verify<{ jti?: string }>(token);
          if (!decoded.jti) return null;
          return authService.validateSession(decoded.jti);
        } catch {
          return null;
        }
      },
    };

    const healthRepo = new HealthRepository(database, cache);
    const healthService = new HealthService(healthRepo);
    const publicCatalogService = new PublicCatalogService(configProvider, cache);
    const roleService = new RoleService(roleRepo, userRepo, sessionRepo, cache);
    const pinService = new PinService(pinRepo, configProvider, cache);
    const checklistService = new ChecklistService(checklistRepo, pinRepo, cache);
    const cheatService = new CheatService(cheatRepo, cache);
    const communityService = new CommunityService(
      communityRepo,
      pinRepo,
      configProvider,
      cache
    );
    const authGuard = new AuthGuard(tokenVerifier);

    const publicController = new PublicSystemController(
      healthService,
      publicCatalogService,
      translator
    );
    const publicMapController = new PublicMapController(pinService, translator);
    const cheatController = new CheatController(cheatService, translator);
    const communityController = new CommunityController(
      communityService,
      translator
    );
    const privateController = new PrivateSystemController(authService, translator);
    const authController = new AuthController(
      authService,
      translator,
      env.values.APP_VERSION
    );
    const roleController = new RoleController(roleService, translator);
    const checklistController = new ChecklistController(
      checklistService,
      translator
    );
    const geoIpResolver = new GeoIpResolver(cache, env.values.NODE_ENV === "test");
    const telemetryController = new TelemetryController(
      telemetryService,
      geoIpResolver,
      tokenVerifier,
      translator
    );
    const adminOpsRepo =
      this.deps.adminOpsRepo ?? (pgDb ? new AdminOpsRepository(pgDb) : null);
    const redisInspector =
      cache instanceof RedisCacheService ? cache : null;
    const adminOpsService = new AdminOpsService(
      adminOpsRepo,
      database,
      cache,
      redisInspector
    );
    const adminOpsController = new AdminOpsController(
      adminOpsService,
      translator
    );

    app.addHook("onClose", async () => {
      await telemetryService.flushApiRequestLogs();
    });

    registerPublicRoutes(
      app,
      publicController,
      authController,
      publicMapController,
      cheatController,
      communityController,
      telemetryController
    );
    registerPrivateRoutes(
      app,
      authGuard,
      privateController,
      authController,
      roleController,
      checklistController,
      publicMapController,
      communityController,
      adminOpsController
    );

    const initializeDatabase = async () => {
      if (!pgDb) return;
      const initializer = new DatabaseInitializer(pgDb, configProvider, {
        ownerUsernames: env.ownerUsernames,
        pruneRemovedSeeds: env.values.PRUNE_REMOVED_SEEDS,
      });
      await initializer.initialize();
      await Promise.all([
        cache.deleteByPrefix(cache.key("session", "")),
        cache.deleteByPrefix(cache.key("pins", "")),
        cache.deleteByPrefix(cache.key("pin", "")),
        cache.deleteByPrefix(cache.key("catalog", "")),
        cache.deleteByPrefix(cache.key("public", "")),
        cache.deleteByPrefix(cache.key("cheats", "")),
      ]);
    };

    return {
      app,
      database,
      cache,
      configProvider,
      translator,
      initializeDatabase,
      pruneExpiredTelemetry: () => telemetryService.pruneExpiredTelemetry(),
    };
  }
}
