import Fastify, { type FastifyInstance } from "fastify";
import compress from "@fastify/compress";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import fastifyJwt from "@fastify/jwt";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { CacheKeys } from "./config/CacheKeys.js";
import { ConfigRegistry } from "./config/ConfigRegistry.js";
import type { EnvConfig } from "./config/EnvConfig.js";
import { classifyUserAgent } from "./domain/algorithms/BotTrafficClassifier.js";
import { ErrorAuditor } from "./domain/errors/ErrorAuditor.js";
import type {
  IAdminOpsRepository,
  IAppDatabase,
  IAuthVerificationCodeRepository,
  ICacheService,
  ICheatRepository,
  IChecklistRepository,
  ICommunityRepository,
  IConfigProvider,
  IDatabaseClient,
  IEasterEggRepository,
  IEmailTemplateRenderer,
  IErrorAuditor,
  IErrorLogRepository,
  IFashionRepository,
  IMailObservabilityRepository,
  IMailService,
  IPasswordHasher,
  IPersonalNoteRepository,
  IPinRepository,
  IProgressRepository,
  IRedisInspector,
  IRoleRepository,
  ISessionRepository,
  IStalwartMetricsSyncService,
  ITelemetryRepository,
  ITokenVerifier,
  ITranslationService,
  IUserRepository,
  IVehicleRepository,
  StalwartSyncResult,
} from "./domain/interfaces/index.js";
import { RedisCacheService } from "./infrastructure/cache/RedisCacheService.js";
import { DatabaseInitializer } from "./infrastructure/database/DatabaseInitializer.js";
import { PostgresDatabase } from "./infrastructure/database/PostgresDatabase.js";
import { AuthCookieManager } from "./infrastructure/http/AuthCookieManager.js";
import { IdempotencyService } from "./infrastructure/http/IdempotencyService.js";
import { JwtTokenVerifier } from "./infrastructure/http/JwtTokenVerifier.js";
import { AuditedMailService } from "./infrastructure/mail/AuditedMailService.js";
import { EmailTemplateRenderer } from "./infrastructure/mail/EmailTemplateRenderer.js";
import { MailServiceFactory } from "./infrastructure/mail/MailServiceFactory.js";
import { StalwartMetricsSyncService } from "./infrastructure/mail/StalwartMetricsSyncService.js";
import { AntiBotGuard } from "./infrastructure/security/AntiBotGuard.js";
import { BcryptPasswordHasher } from "./infrastructure/security/BcryptPasswordHasher.js";
import { AdminOpsController } from "./presentation/http/controllers/AdminOpsController.js";
import { AdminEmailController } from "./presentation/http/controllers/AdminEmailController.js";
import { AdminPinController } from "./presentation/http/controllers/AdminPinController.js";
import { AuthController } from "./presentation/http/controllers/AuthController.js";
import { CheatController } from "./presentation/http/controllers/CheatController.js";
import { ChecklistController } from "./presentation/http/controllers/ChecklistController.js";
import { ContactController } from "./presentation/http/controllers/ContactController.js";
import { EasterEggController } from "./presentation/http/controllers/EasterEggController.js";
import { FashionController } from "./presentation/http/controllers/FashionController.js";
import { ModerationController } from "./presentation/http/controllers/ModerationController.js";
import { PersonalNoteController } from "./presentation/http/controllers/PersonalNoteController.js";
import { PinMediaController } from "./presentation/http/controllers/PinMediaController.js";
import { PinTipController } from "./presentation/http/controllers/PinTipController.js";
import { PrivateSystemController } from "./presentation/http/controllers/PrivateSystemController.js";
import { ProgressController } from "./presentation/http/controllers/ProgressController.js";
import { PublicMapController } from "./presentation/http/controllers/PublicMapController.js";
import { PublicProfileController } from "./presentation/http/controllers/PublicProfileController.js";
import { PublicSystemController } from "./presentation/http/controllers/PublicSystemController.js";
import { RoleController } from "./presentation/http/controllers/RoleController.js";
import { TelemetryController } from "./presentation/http/controllers/TelemetryController.js";
import { VehicleController } from "./presentation/http/controllers/VehicleController.js";
import { VideoGuideController } from "./presentation/http/controllers/VideoGuideController.js";
import { registerGlobalErrorHandlers } from "./presentation/http/errorHandler.js";
import { AuthGuard } from "./presentation/http/middlewares/AuthGuard.js";
import { CsrfGuard } from "./presentation/http/middlewares/CsrfGuard.js";
import { registerPrivateRoutes } from "./presentation/http/routes/privateRoutes.js";
import { registerPublicRoutes } from "./presentation/http/routes/publicRoutes.js";
import { AdminOpsRepository } from "./repositories/AdminOpsRepository.js";
import { AutomatedEmailRepository } from "./repositories/AutomatedEmailRepository.js";
import { AuthVerificationCodeRepository } from "./repositories/AuthVerificationCodeRepository.js";
import { CheatRepository } from "./repositories/CheatRepository.js";
import { ChecklistRepository } from "./repositories/ChecklistRepository.js";
import { CommunityRepository } from "./repositories/CommunityRepository.js";
import { EasterEggRepository } from "./repositories/EasterEggRepository.js";
import { ErrorLogRepository } from "./repositories/ErrorLogRepository.js";
import { FashionRepository } from "./repositories/FashionRepository.js";
import { HealthRepository } from "./repositories/HealthRepository.js";
import { MailObservabilityRepository } from "./repositories/MailObservabilityRepository.js";
import { PersonalNoteRepository } from "./repositories/PersonalNoteRepository.js";
import { PinRepository } from "./repositories/PinRepository.js";
import { ProgressRepository } from "./repositories/ProgressRepository.js";
import { RoleRepository } from "./repositories/RoleRepository.js";
import { SessionRepository } from "./repositories/SessionRepository.js";
import { TelemetryRepository } from "./repositories/TelemetryRepository.js";
import { UserRepository } from "./repositories/UserRepository.js";
import { VehicleRepository } from "./repositories/VehicleRepository.js";
import { AdminOpsService } from "./services/AdminOpsService.js";
import { AuthService } from "./services/AuthService.js";
import { AutomatedEmailService } from "./services/AutomatedEmailService.js";
import { CheatService } from "./services/CheatService.js";
import { ChecklistService } from "./services/ChecklistService.js";
import { ContactService } from "./services/ContactService.js";
import { EasterEggService } from "./services/EasterEggService.js";
import { FashionService } from "./services/FashionService.js";
import { GeoIpResolver } from "./services/GeoIpResolver.js";
import { HealthService } from "./services/HealthService.js";
import { ModerationService } from "./services/ModerationService.js";
import { PersonalNoteService } from "./services/PersonalNoteService.js";
import { PinMediaService } from "./services/PinMediaService.js";
import { PinService } from "./services/PinService.js";
import { PinTipService } from "./services/PinTipService.js";
import { ProgressService } from "./services/ProgressService.js";
import { PublicCatalogService } from "./services/PublicCatalogService.js";
import { PublicProfileService } from "./services/PublicProfileService.js";
import { RoleService } from "./services/RoleService.js";
import { SessionService } from "./services/SessionService.js";
import { TelemetryService } from "./services/TelemetryService.js";
import { UserAccountService } from "./services/UserAccountService.js";
import { VehicleService } from "./services/VehicleService.js";
import { VideoGuideService } from "./services/VideoGuideService.js";
import { MessageResponseBuilder } from "./shared/messages/MessageResponse.js";
import { TranslationService } from "./shared/translations/TranslationService.js";

function isAppDatabase(db: IDatabaseClient): db is IAppDatabase {
  return (
    "getDb" in db &&
    typeof (db as Partial<IAppDatabase>).getDb === "function" &&
    "withTransaction" in db &&
    typeof (db as Partial<IAppDatabase>).withTransaction === "function"
  );
}

function isRedisInspector(cache: ICacheService): cache is ICacheService & IRedisInspector {
  return (
    "getAdminStats" in cache &&
    typeof (cache as Partial<IRedisInspector>).getAdminStats === "function" &&
    "scanKeys" in cache &&
    typeof (cache as Partial<IRedisInspector>).scanKeys === "function"
  );
}

export interface AppBuilderDependencies {
  env: EnvConfig;
  configProvider?: IConfigProvider;
  translator?: ITranslationService;
  database?: IDatabaseClient;
  cache?: ICacheService;
  redisInspector?: IRedisInspector | null;
  passwordHasher?: IPasswordHasher;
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
  fashionRepo?: IFashionRepository;
  vehicleRepo?: IVehicleRepository;
  easterEggRepo?: IEasterEggRepository;
  personalNoteRepo?: IPersonalNoteRepository;
  progressRepo?: IProgressRepository;
  telemetryRepo?: ITelemetryRepository;
  authVerificationCodeRepo?: IAuthVerificationCodeRepository;
  mailObservabilityRepo?: IMailObservabilityRepository;
  mailService?: IMailService;
  stalwartMetricsSyncService?: IStalwartMetricsSyncService;
  emailTemplateRenderer?: IEmailTemplateRenderer;
  tokenVerifier?: ITokenVerifier;
}

export interface BuiltApp {
  app: FastifyInstance;
  database: IDatabaseClient;
  cache: ICacheService;
  configProvider: IConfigProvider;
  translator: ITranslationService;
  initializeDatabase: () => Promise<void>;
  markExpiredSessions: () => Promise<number>;
  pruneExpiredTelemetry: () => Promise<{
    deletedAnalytics: number;
    deletedApiLogs: number;
  }>;
  pruneExpiredVerificationCodes: () => Promise<number>;
  syncStalwartMetrics: () => Promise<StalwartSyncResult>;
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
    const appDb = isAppDatabase(database) ? database : undefined;

    const errorLogRepo =
      this.deps.errorLogRepo ?? (appDb ? new ErrorLogRepository(appDb) : undefined);
    const errorAuditor = this.deps.errorAuditor ?? new ErrorAuditor(errorLogRepo);

    const app = Fastify({
      logger: env.values.NODE_ENV !== "test",
      trustProxy: env.trustProxy,
      bodyLimit: 8 * 1024 * 1024,
    });

    await app.register(compress, { global: true });
    await app.register(helmet, { contentSecurityPolicy: false });
    await app.register(cors, {
      origin: env.corsOrigins,
      credentials: true,
    });
    await app.register(cookie);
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

    registerGlobalErrorHandlers(app, translator, errorAuditor);

    if (
      !appDb &&
      (!this.deps.userRepo ||
        !this.deps.sessionRepo ||
        !this.deps.roleRepo ||
        !this.deps.pinRepo ||
        !this.deps.checklistRepo ||
        !this.deps.cheatRepo ||
        !this.deps.communityRepo ||
        !this.deps.fashionRepo ||
        !this.deps.vehicleRepo ||
        !this.deps.easterEggRepo ||
        !this.deps.telemetryRepo)
    ) {
      throw new Error(
        "Custom database implementations require all domain repository dependencies to be provided."
      );
    }

    const userRepo = this.deps.userRepo ?? new UserRepository(appDb!);
    const sessionRepo = this.deps.sessionRepo ?? new SessionRepository(appDb!);
    const roleRepo = this.deps.roleRepo ?? new RoleRepository(appDb!);
    const pinRepo = this.deps.pinRepo ?? new PinRepository(appDb!);
    const checklistRepo =
      this.deps.checklistRepo ?? new ChecklistRepository(appDb!);
    const cheatRepo = this.deps.cheatRepo ?? new CheatRepository(appDb!);
    const communityRepo =
      this.deps.communityRepo ?? new CommunityRepository(appDb!);
    const fashionRepo = this.deps.fashionRepo ?? new FashionRepository(appDb!);
    const vehicleRepo = this.deps.vehicleRepo ?? new VehicleRepository(appDb!);
    const easterEggRepo =
      this.deps.easterEggRepo ?? new EasterEggRepository(appDb!);
    const personalNoteRepo =
      this.deps.personalNoteRepo ??
      (appDb
        ? new PersonalNoteRepository(appDb)
        : {
            listByUserId: async () => [],
            upsertNote: async (input) => ({
              id: 1,
              userId: input.userId,
              targetType: input.targetType,
              targetSlug: input.targetSlug,
              targetTitle: input.targetTitle ?? null,
              content: input.content,
              createdAt: Date.now(),
              updatedAt: Date.now(),
            }),
            deleteNote: async () => false,
          });
    const progressRepo: IProgressRepository =
      this.deps.progressRepo ??
      (appDb
        ? new ProgressRepository(appDb)
        : {
            ensureDefaultSaveSlot: async (userId) => ({
              id: 1,
              userId,
              name: "Main Save",
              isDefault: true,
              shareSlug: `vcg-${userId}-default`,
              isPublic: true,
              createdAt: Date.now(),
              updatedAt: Date.now(),
            }),
            listSaveSlots: async () => [],
            findSaveSlotById: async () => null,
            findSaveSlotByShareSlug: async () => null,
            createSaveSlot: async (input) => ({
              id: 2,
              userId: input.userId,
              name: input.name,
              isDefault: false,
              shareSlug: input.shareSlug,
              isPublic: input.isPublic ?? true,
              createdAt: Date.now(),
              updatedAt: Date.now(),
            }),
            updateSaveSlot: async () => null,
            deleteSaveSlot: async () => false,
            listEntries: async () => [],
            upsertEntry: async (input) => ({
              id: 1,
              userId: input.userId,
              saveSlotId: input.saveSlotId,
              domainType: input.domainType,
              itemSlug: input.itemSlug,
              completedCount: input.completedCount,
              completed: input.completed,
              metadata: input.metadata ?? {},
              updatedAt: Date.now(),
            }),
            bulkMergeEntries: async () => [],
          });
    const telemetryRepo =
      this.deps.telemetryRepo ?? new TelemetryRepository(appDb!);
    const authVerificationCodeRepo: IAuthVerificationCodeRepository =
      this.deps.authVerificationCodeRepo ??
      (appDb
        ? new AuthVerificationCodeRepository(appDb)
        : (() => {
            const items: Array<{
              id: number;
              userId: number;
              purpose: "email_verification" | "password_reset" | "account_recovery";
              codeHash: string;
              attempts: number;
              maxAttempts: number;
              expiresAt: number;
              consumedAt: number | null;
              createdIp: string | null;
              createdAt: number;
            }> = [];
            let seq = 1;
            return {
              createAndInvalidatePrevious: async (input) => {
                for (const item of items) {
                  if (
                    item.userId === input.userId &&
                    item.purpose === input.purpose &&
                    item.consumedAt === null
                  ) {
                    item.consumedAt = input.now;
                  }
                }
                const record = {
                  id: seq++,
                  userId: input.userId,
                  purpose: input.purpose,
                  codeHash: input.codeHash,
                  attempts: 0,
                  maxAttempts: input.maxAttempts,
                  expiresAt: input.expiresAt,
                  consumedAt: null,
                  createdIp: input.createdIp,
                  createdAt: input.now,
                };
                items.push(record);
                return { ...record };
              },
              findLatestActive: async (userId, purpose, now) => {
                const match = [...items]
                  .reverse()
                  .find(
                    (x) =>
                      x.userId === userId &&
                      x.purpose === purpose &&
                      x.consumedAt === null &&
                      x.expiresAt > now
                  );
                return match ? { ...match } : null;
              },
              findLatestByUserAndPurpose: async (userId, purpose) => {
                const match = [...items]
                  .reverse()
                  .find((x) => x.userId === userId && x.purpose === purpose);
                return match ? { ...match } : null;
              },
              incrementAttempts: async (id) => {
                const match = items.find((x) => x.id === id);
                if (!match) return 0;
                match.attempts += 1;
                return match.attempts;
              },
              markConsumed: async (id, consumedAt) => {
                const match = items.find(
                  (x) => x.id === id && x.consumedAt === null
                );
                if (!match) return false;
                match.consumedAt = consumedAt;
                return true;
              },
              invalidateAllForUser: async (userId, purpose, consumedAt) => {
                let count = 0;
                for (const item of items) {
                  if (
                    item.userId === userId &&
                    item.purpose === purpose &&
                    item.consumedAt === null
                  ) {
                    item.consumedAt = consumedAt;
                    count += 1;
                  }
                }
                return count;
              },
              deleteExpired: async (olderThanEpochMs) => {
                let count = 0;
                for (let i = items.length - 1; i >= 0; i -= 1) {
                  if (items[i]!.expiresAt < olderThanEpochMs) {
                    items.splice(i, 1);
                    count += 1;
                  }
                }
                return count;
              },
            };
          })());
    const adminOpsRepo =
      this.deps.adminOpsRepo ?? (appDb ? new AdminOpsRepository(appDb) : null);

    const telemetryService = new TelemetryService(telemetryRepo);
    const antiBotGuard = new AntiBotGuard({
      cache,
      turnstileSecretKey: env.values.TURNSTILE_SECRET_KEY,
      onBotEvent: (ev) => {
        void telemetryService
          .ingestEvents({
            sessionKey: `sec-${Date.now()}`,
            countryCode: null,
            userAgent: "AntiBotGuard",
            events: [
              {
                eventType: ev.eventType,
                pagePath: ev.scope,
                metadata: {
                  reason: ev.reason,
                  ipMasked: ev.ip.replace(/\d+$/, "xxx"),
                },
              },
            ],
          })
          .catch(() => undefined);
      },
    });

    const cookieManager = new AuthCookieManager(env);
    const csrfGuard = new CsrfGuard({
      cookieManager,
      allowedOrigins: env.corsOrigins,
    });
    app.addHook("preHandler", csrfGuard.enforce);

    /* Global REST API Observability Hook + anti-cache hardening for authenticated/auth routes */
    app.addHook("onSend", async (request, reply, payload) => {
      reply.header("X-API-Version", "1.0");
      const routePath =
        request.routeOptions?.url ?? request.url.split("?")[0] ?? "/";
      if (
        (routePath.startsWith("/v1/") && !routePath.startsWith("/v1/public/")) ||
        routePath.startsWith("/v1/public/auth/")
      ) {
        reply.header(
          "Cache-Control",
          "no-store, no-cache, must-revalidate, private"
        );
        reply.header("Pragma", "no-cache");
        reply.header("Vary", "Cookie, Authorization, Origin");
      }
      return payload;
    });
    app.addHook("onResponse", async (request, reply) => {
      const route = request.routeOptions?.url ?? request.url.split("?")[0] ?? "/";
      if (!route.startsWith("/v1/") || route === "/v1/public/telemetry/events") {
        return;
      }
      const rawUa = request.headers["user-agent"] as string | undefined;
      const uaInfo = classifyUserAgent(rawUa);
      const cfCountry =
        ((request.headers["cf-ipcountry"] as string | undefined) ?? null)?.slice(
          0,
          8
        ) ?? null;

      telemetryService.recordApiRequestNonBlocking({
        method: request.method,
        route: route.slice(0, 200),
        statusCode: reply.statusCode,
        latencyMs: Math.max(0, Math.round(reply.elapsedTime)),
        userId: request.authUser?.id ?? null,
        ip: request.ip ?? null,
        countryCode: cfCountry,
        userAgentCategory: uaInfo.category,
        botName: uaInfo.botName,
        createdAt: Date.now(),
      });

      if (
        route !== "/v1/public/health" &&
        (reply.statusCode === 429 ||
          reply.statusCode === 403 ||
          uaInfo.category === "malicious_bot" ||
          uaInfo.category === "search_crawler" ||
          uaInfo.category === "ai_crawler" ||
          uaInfo.category === "social_preview")
      ) {
        const eventType =
          reply.statusCode === 429
            ? "security_rate_limited"
            : reply.statusCode === 403 || uaInfo.category === "malicious_bot"
              ? "security_bot_blocked"
              : "crawler_hit";
        void telemetryService
          .ingestEvents({
            sessionKey: `edge-${uaInfo.botName ?? "bot"}`.slice(0, 64),
            userId: request.authUser?.id ?? null,
            countryCode: cfCountry,
            userAgent: rawUa,
            events: [
              {
                eventType,
                pagePath: route.slice(0, 255),
                metadata: {
                  method: request.method,
                  statusCode: reply.statusCode,
                  botName: uaInfo.botName,
                  category: uaInfo.category,
                },
              },
            ],
          })
          .catch(() => undefined);
      }
    });

    const mailObservabilityRepo =
      this.deps.mailObservabilityRepo ??
      (appDb ? new MailObservabilityRepository(appDb) : null);
    const mailService =
      this.deps.mailService ??
      new AuditedMailService({
        inner: MailServiceFactory.create(env),
        repo: mailObservabilityRepo,
        defaultFrom: env.values.MAIL_FROM,
      });
    const stalwartSyncService =
      this.deps.stalwartMetricsSyncService ??
      (mailObservabilityRepo
        ? new StalwartMetricsSyncService({
            jmapUrl: env.values.STALWART_JMAP_URL,
            adminUser: env.values.STALWART_ADMIN_USER,
            adminPass: env.values.STALWART_ADMIN_PASS,
            repo: mailObservabilityRepo,
          })
        : null);
    const emailTemplateRenderer =
      this.deps.emailTemplateRenderer ??
      new EmailTemplateRenderer(configProvider, translator);

    const passwordHasher =
      this.deps.passwordHasher ?? new BcryptPasswordHasher();
    const jwtSigner = {
      sign: (
        payload: { sub: string; jti: string; username: string; role: string },
        expiresInSeconds: number
      ) => app.jwt.sign(payload, { expiresIn: expiresInSeconds }),
    };

    const authService = new AuthService({
      userRepo,
      sessionRepo,
      roleRepo,
      verificationCodeRepo: authVerificationCodeRepo,
      cache,
      jwtSigner,
      passwordHasher,
      mailService,
      emailTemplateRenderer,
      codeHmacSecret: env.values.JWT_SECRET,
      verificationConfig: appConfig.authVerification,
      defaultVersion: env.values.APP_VERSION,
      defaultHours: env.values.JWT_EXPIRES_HOURS_DEFAULT,
      fastHours: env.values.JWT_EXPIRES_HOURS_FAST,
    });
    const sessionService = new SessionService({
      userRepo,
      sessionRepo,
      roleRepo,
      cache,
      jwtSigner,
      sessionValidator: authService,
      defaultHours: env.values.JWT_EXPIRES_HOURS_DEFAULT,
      fastHours: env.values.JWT_EXPIRES_HOURS_FAST,
    });
    const userAccountService = new UserAccountService({
      userRepo,
      sessionRepo,
      roleRepo,
      cache,
      passwordHasher,
    });

    const tokenVerifier =
      this.deps.tokenVerifier ?? new JwtTokenVerifier(app.jwt, authService);

    const healthRepo = new HealthRepository(database, cache);
    const healthService = new HealthService(healthRepo);
    const publicCatalogService = new PublicCatalogService(configProvider, cache);
    const roleService = new RoleService(roleRepo, userRepo, sessionRepo, cache);
    const pinService = new PinService(pinRepo, configProvider, cache);
    const checklistService = new ChecklistService(checklistRepo, pinRepo, cache);
    const cheatService = new CheatService(cheatRepo, cache);
    const videoGuideService = new VideoGuideService(
      communityRepo,
      pinRepo,
      configProvider,
      cache,
      pinService
    );
    const pinMediaService = new PinMediaService(
      communityRepo,
      pinRepo,
      configProvider,
      cache
    );
    const pinTipService = new PinTipService(communityRepo, pinRepo, cache);
    const fashionService = new FashionService(
      fashionRepo,
      pinRepo,
      configProvider,
      cache
    );
    const vehicleService = new VehicleService(
      vehicleRepo,
      pinRepo,
      configProvider,
      cache
    );
    const easterEggService = new EasterEggService(
      easterEggRepo,
      pinRepo,
      configProvider,
      cache
    );
    const personalNoteService = new PersonalNoteService(personalNoteRepo, cache);
    const progressService = new ProgressService(
      progressRepo,
      checklistRepo,
      vehicleRepo,
      configProvider,
      cache
    );
    const moderationService = new ModerationService(
      communityRepo,
      configProvider,
      cache,
      pinService
    );
    const publicProfileService = new PublicProfileService(communityRepo);
    const geoIpResolver = new GeoIpResolver(cache, env.values.NODE_ENV === "test");
    const redisInspector =
      this.deps.redisInspector !== undefined
        ? this.deps.redisInspector
        : isRedisInspector(cache)
          ? cache
          : null;
    const adminOpsService = new AdminOpsService(
      adminOpsRepo,
      database,
      cache,
      redisInspector,
      userRepo,
      sessionRepo
    );

    const idempotencyService = new IdempotencyService(cache);
    const messageBuilder = new MessageResponseBuilder(translator);
    const authGuard = new AuthGuard(tokenVerifier, cookieManager);

    const systemController = new PublicSystemController(
      healthService,
      publicCatalogService,
      translator
    );
    const mapController = new PublicMapController(
      pinService,
      translator,
      messageBuilder,
      configProvider
    );
    const cheatController = new CheatController(
      cheatService,
      translator,
      messageBuilder,
      configProvider
    );
    const privateController = new PrivateSystemController(
      userAccountService,
      translator,
      messageBuilder,
      {
        authService,
        cookieManager,
        defaultVersion: env.values.APP_VERSION,
      }
    );
    const authController = new AuthController(
      authService,
      sessionService,
      translator,
      env.values.APP_VERSION,
      messageBuilder,
      antiBotGuard,
      cookieManager
    );
    const roleController = new RoleController(
      roleService,
      translator,
      messageBuilder
    );
    const checklistController = new ChecklistController(
      checklistService,
      translator,
      messageBuilder,
      idempotencyService
    );
    const pinMediaController = new PinMediaController(
      pinMediaService,
      translator,
      messageBuilder,
      idempotencyService
    );
    const videoGuideController = new VideoGuideController(
      videoGuideService,
      translator,
      messageBuilder,
      idempotencyService
    );
    const pinTipController = new PinTipController(
      pinTipService,
      translator,
      messageBuilder,
      configProvider,
      idempotencyService
    );
    const moderationController = new ModerationController(
      moderationService,
      translator,
      messageBuilder,
      idempotencyService
    );
    const publicProfileController = new PublicProfileController(
      publicProfileService,
      translator,
      messageBuilder
    );
    const telemetryController = new TelemetryController(
      telemetryService,
      geoIpResolver,
      translator,
      messageBuilder
    );
    const adminOpsController = new AdminOpsController(
      adminOpsService,
      translator,
      messageBuilder
    );
    const automatedEmailRepo = appDb
      ? new AutomatedEmailRepository(appDb)
      : null;
    const automatedEmailService = automatedEmailRepo
      ? new AutomatedEmailService({
          repo: automatedEmailRepo,
          mailService,
          cache,
          configProvider,
          testRecipient:
            env.values.MAIL_CONTACT_TO || appConfig.contact.supportEmail,
        })
      : null;
    const adminEmailController = automatedEmailService
      ? new AdminEmailController(
          automatedEmailService,
          translator,
          messageBuilder
        )
      : undefined;
    const adminPinController = new AdminPinController(
      pinService,
      translator,
      messageBuilder
    );
    const fashionController = new FashionController(
      fashionService,
      translator,
      messageBuilder,
      configProvider,
      idempotencyService
    );
    const vehicleController = new VehicleController(
      vehicleService,
      translator,
      messageBuilder,
      configProvider,
      idempotencyService
    );
    const easterEggController = new EasterEggController(
      easterEggService,
      translator,
      messageBuilder,
      configProvider,
      idempotencyService
    );
    const personalNoteController = new PersonalNoteController(
      personalNoteService,
      translator,
      messageBuilder
    );
    const progressController = new ProgressController(
      progressService,
      translator,
      messageBuilder
    );
    const contactService = new ContactService({
      mailService,
      recipients: {
        support:
          env.values.MAIL_CONTACT_TO || appConfig.contact.supportEmail,
        commercial:
          env.values.MAIL_COMMERCIAL_TO || appConfig.contact.commercialEmail,
        privacy:
          env.values.MAIL_PRIVACY_TO || appConfig.contact.privacyEmail,
        dmca: env.values.MAIL_DMCA_TO || appConfig.contact.dmcaEmail,
      },
    });
    const contactController = new ContactController(
      contactService,
      translator,
      messageBuilder,
      telemetryService
    );

    app.addHook("onClose", async () => {
      await telemetryService.flushApiRequestLogs();
      await mailService.close?.();
    });

    registerPublicRoutes(app, {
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
      rateLimits: appConfig.rateLimits,
    });
    registerPrivateRoutes(app, {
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
    });

    const initializeDatabase = async () => {
      if (!appDb) return;
      const initializer = new DatabaseInitializer(appDb, configProvider, {
        ownerUsernames: env.ownerUsernames,
        pruneRemovedSeeds: env.values.PRUNE_REMOVED_SEEDS,
      });
      await initializer.initialize();
      pinService.invalidatePublishedMemoryCache();
      await Promise.all([
        cache.deleteByPrefix(CacheKeys.prefixes.pins),
        cache.deleteByPrefix(CacheKeys.prefixes.pin),
        cache.deleteByPrefix(CacheKeys.prefixes.catalog),
        cache.deleteByPrefix(CacheKeys.prefixes.public),
        cache.deleteByPrefix(CacheKeys.prefixes.cheats),
        cache.deleteByPrefix(CacheKeys.prefixes.fashion),
        cache.deleteByPrefix(CacheKeys.prefixes.outfits),
        cache.deleteByPrefix(CacheKeys.prefixes.vehicles),
        cache.deleteByPrefix(CacheKeys.prefixes.easterEggs),
      ]);
    };

    return {
      app,
      database,
      cache,
      configProvider,
      translator,
      initializeDatabase,
      markExpiredSessions: () => sessionService.markExpiredSessions(),
      pruneExpiredTelemetry: () => telemetryService.pruneExpiredTelemetry(),
      pruneExpiredVerificationCodes: () =>
        authService.pruneExpiredVerificationCodes(),
      syncStalwartMetrics: () =>
        stalwartSyncService
          ? stalwartSyncService.syncNow()
          : Promise.resolve({
              configured: false,
              accountsSynced: 0,
              messagesSynced: 0,
              errors: [],
            }),
    };
  }
}
