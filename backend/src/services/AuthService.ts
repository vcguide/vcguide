import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { CacheKeys } from "../config/CacheKeys.js";
import {
  ConflictError,
  EmailNotVerifiedError,
  ForbiddenError,
  RateLimitError,
  ServiceUnavailableError,
  UnauthorizedError,
  ValidationError,
} from "../domain/errors/AppError.js";
import type {
  AuthenticatedUser,
  AuthLoginResult,
  AuthRegisterResult,
  AuthVerificationPurpose,
  CachedSessionPayload,
  IAuthService,
  IAuthVerificationCodeRepository,
  ICacheService,
  IEmailTemplateRenderer,
  IJwtSigner,
  IMailService,
  IPasswordHasher,
  IRoleRepository,
  ISessionRepository,
  IUserRepository,
  RequestClientMeta,
  RoleRecord,
  SafeUserDto,
  UserRecord,
  VerificationCodeDispatchResult,
} from "../domain/interfaces/index.js";
import { extractPgErrorCode } from "../infrastructure/database/pgErrors.js";
import { NoopMailService } from "../infrastructure/mail/NoopMailService.js";
import { BcryptPasswordHasher } from "../infrastructure/security/BcryptPasswordHasher.js";

export type { CachedSessionPayload, IJwtSigner, RequestClientMeta, SafeUserDto };

export interface AuthVerificationRuntimeConfig {
  codeLength: number;
  ttlSeconds: number;
  maxAttempts: number;
  resendCooldownSeconds: number;
  rateLimitWindowSeconds: number;
  rateLimitMaxRequests: number;
}

const DEFAULT_VERIFICATION_CONFIG: AuthVerificationRuntimeConfig = {
  codeLength: 6,
  ttlSeconds: 900,
  maxAttempts: 5,
  resendCooldownSeconds: 60,
  rateLimitWindowSeconds: 900,
  rateLimitMaxRequests: 5,
};

export function toSafeUserDto(
  user: UserRecord,
  role: RoleRecord | null,
  effectivePermissions?: string[]
): SafeUserDto {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    email: user.email,
    plan: user.plan,
    status: user.status,
    avatarUrl: user.avatarUrl,
    role: role
      ? {
          id: role.id,
          code: role.code,
          namePt: role.namePt,
          prefix: role.prefix,
          colorHex: role.colorHex,
          weight: role.weight,
          permissions: effectivePermissions ?? role.permissions,
        }
      : null,
    firstLogin: user.firstLogin,
    lastLogin: user.lastLogin,
    firstIp: user.firstIp,
    lastIp: user.lastIp,
    registeredIp: user.registeredIp,
    firstProxy: user.firstProxy,
    lastProxy: user.lastProxy,
    firstVersion: user.firstVersion,
    lastVersion: user.lastVersion,
    firstPlatform: user.firstPlatform,
    lastPlatform: user.lastPlatform,
    preferredLanguage: user.preferredLanguage,
    displayNameUpdatedAt: user.displayNameUpdatedAt ?? null,
    usernameUpdatedAt: user.usernameUpdatedAt ?? null,
    emailUpdatedAt: user.emailUpdatedAt ?? null,
    emailVerified: Boolean(user.emailVerifiedAt),
    emailVerifiedAt: user.emailVerifiedAt ?? null,
    registeredAt: user.registeredAt,
  };
}

/**
 * Authentication, email verification, password reset, account recovery & session validation service.
 */
export class AuthService implements IAuthService {
  private readonly userRepo: IUserRepository;
  private readonly sessionRepo: ISessionRepository;
  private readonly roleRepo: IRoleRepository;
  private readonly verificationCodeRepo?: IAuthVerificationCodeRepository;
  private readonly cache: ICacheService;
  private readonly jwtSigner: IJwtSigner;
  private readonly passwordHasher: IPasswordHasher;
  private readonly mailService: IMailService;
  private readonly emailTemplateRenderer?: IEmailTemplateRenderer;
  private readonly codeHmacSecret: string;
  private readonly verificationConfig: AuthVerificationRuntimeConfig;
  private readonly defaultVersion: string;
  private readonly defaultHours: number;
  private readonly fastHours: number;

  constructor(deps: {
    userRepo: IUserRepository;
    sessionRepo: ISessionRepository;
    roleRepo: IRoleRepository;
    verificationCodeRepo?: IAuthVerificationCodeRepository;
    cache: ICacheService;
    jwtSigner: IJwtSigner;
    passwordHasher?: IPasswordHasher;
    mailService?: IMailService;
    emailTemplateRenderer?: IEmailTemplateRenderer;
    codeHmacSecret?: string;
    verificationConfig?: AuthVerificationRuntimeConfig;
    defaultVersion: string;
    defaultHours: number;
    fastHours: number;
  }) {
    this.userRepo = deps.userRepo;
    this.sessionRepo = deps.sessionRepo;
    this.roleRepo = deps.roleRepo;
    this.verificationCodeRepo = deps.verificationCodeRepo;
    this.cache = deps.cache;
    this.jwtSigner = deps.jwtSigner;
    this.passwordHasher = deps.passwordHasher ?? new BcryptPasswordHasher();
    this.mailService = deps.mailService ?? new NoopMailService();
    this.emailTemplateRenderer = deps.emailTemplateRenderer;
    this.codeHmacSecret =
      deps.codeHmacSecret ?? "vcguide_auth_verification_dev_hmac_secret";
    this.verificationConfig =
      deps.verificationConfig ?? DEFAULT_VERIFICATION_CONFIG;
    this.defaultVersion = deps.defaultVersion;
    this.defaultHours = deps.defaultHours;
    this.fastHours = deps.fastHours;
  }

  private generateCode(): string {
    const length = this.verificationConfig.codeLength;
    const max = 10 ** length;
    return randomInt(0, max).toString().padStart(length, "0");
  }

  private hashCode(
    userId: number,
    purpose: AuthVerificationPurpose,
    code: string
  ): string {
    return createHmac("sha256", this.codeHmacSecret)
      .update(`${userId}:${purpose}:${code}`)
      .digest("hex");
  }

  private timingSafeMatch(hashA: string, hashB: string): boolean {
    const bufA = Buffer.from(hashA, "utf8");
    const bufB = Buffer.from(hashB, "utf8");
    if (bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
  }

  private requireVerificationRepo(): IAuthVerificationCodeRepository {
    if (!this.verificationCodeRepo) {
      throw new Error(
        "IAuthVerificationCodeRepository is required for verification flows."
      );
    }
    return this.verificationCodeRepo;
  }

  private async enforceSendRateAndCooldown(
    purpose: AuthVerificationPurpose,
    targetKey: string,
    ip: string,
    userIdForDbFallback?: number
  ): Promise<void> {
    const windowSeconds = this.verificationConfig.rateLimitWindowSeconds;
    const maxReq = this.verificationConfig.rateLimitMaxRequests;
    const [ipRate, targetRate] = await Promise.all([
      this.cache.checkRateLimit(
        `auth_${purpose}_send_ip`,
        ip || "unknown",
        maxReq * 3,
        windowSeconds
      ),
      this.cache.checkRateLimit(
        `auth_${purpose}_send_target`,
        targetKey || "unknown",
        maxReq,
        windowSeconds
      ),
    ]);

    if (!ipRate.allowed || !targetRate.allowed) {
      throw new RateLimitError();
    }

    const now = Date.now();
    const cooldownMs = this.verificationConfig.resendCooldownSeconds * 1000;
    const cooldownKey = CacheKeys.authCodeCooldown(purpose, targetKey);
    const cachedCooldown = await this.cache.getJson<{ nextAllowedAt: number }>(
      cooldownKey
    );
    if (cachedCooldown && cachedCooldown.nextAllowedAt > now) {
      const remainingSeconds = Math.max(
        1,
        Math.ceil((cachedCooldown.nextAllowedAt - now) / 1000)
      );
      throw new RateLimitError(
        "auth.error.code_cooldown",
        `Aguarde ${remainingSeconds}s antes de solicitar um novo código.`,
        { seconds: remainingSeconds },
        { seconds: remainingSeconds, retryAfterSeconds: remainingSeconds }
      );
    }

    if (userIdForDbFallback && this.verificationCodeRepo) {
      const latest = await this.verificationCodeRepo.findLatestByUserAndPurpose(
        userIdForDbFallback,
        purpose
      );
      if (latest && now - latest.createdAt < cooldownMs) {
        const remainingSeconds = Math.max(
          1,
          Math.ceil((latest.createdAt + cooldownMs - now) / 1000)
        );
        throw new RateLimitError(
          "auth.error.code_cooldown",
          `Aguarde ${remainingSeconds}s antes de solicitar um novo código.`,
          { seconds: remainingSeconds },
          { seconds: remainingSeconds, retryAfterSeconds: remainingSeconds }
        );
      }
    }
  }

  private async setCooldown(
    purpose: AuthVerificationPurpose,
    targetKey: string
  ): Promise<void> {
    const cooldownSeconds = this.verificationConfig.resendCooldownSeconds;
    const nextAllowedAt = Date.now() + cooldownSeconds * 1000;
    await this.cache.setJson(
      CacheKeys.authCodeCooldown(purpose, targetKey),
      { nextAllowedAt },
      cooldownSeconds
    );
  }

  private async issueAndSendCode(input: {
    user: UserRecord;
    purpose: AuthVerificationPurpose;
    lang?: string;
    ip: string | null;
    cooldownKey: string;
  }): Promise<void> {
    const repo = this.requireVerificationRepo();
    const now = Date.now();
    const code = this.generateCode();
    const codeHash = this.hashCode(input.user.id, input.purpose, code);
    const expiresAt = now + this.verificationConfig.ttlSeconds * 1000;
    const expiresInMinutes = Math.max(
      1,
      Math.round(this.verificationConfig.ttlSeconds / 60)
    );

    await repo.createAndInvalidatePrevious({
      userId: input.user.id,
      purpose: input.purpose,
      codeHash,
      maxAttempts: this.verificationConfig.maxAttempts,
      expiresAt,
      createdIp: input.ip,
      now,
    });

    await this.setCooldown(input.purpose, input.cooldownKey);

    if (!this.mailService.isConfigured() || !this.emailTemplateRenderer) {
      return;
    }

    const lang = input.lang ?? input.user.preferredLanguage;
    const rendered =
      input.purpose === "email_verification"
        ? this.emailTemplateRenderer.renderEmailVerification({
            lang,
            username: input.user.username,
            displayName: input.user.displayName,
            code,
            expiresInMinutes,
          })
        : input.purpose === "password_reset"
          ? this.emailTemplateRenderer.renderPasswordReset({
              lang,
              username: input.user.username,
              displayName: input.user.displayName,
              code,
              expiresInMinutes,
            })
          : this.emailTemplateRenderer.renderAccountRecovery({
              lang,
              username: input.user.username,
              displayName: input.user.displayName,
              code,
              expiresInMinutes,
            });

    const result = await this.mailService.send({
      to: input.user.email,
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
      audit: {
        category: input.purpose,
        userId: input.user.id,
        language: lang,
      },
    });

    if (!result.delivered) {
      throw new ServiceUnavailableError(
        "error.mail_unavailable.detail",
        "Não foi possível enviar o e-mail de verificação no momento."
      );
    }
  }

  private async sendWelcomeEmailNonBlocking(user: UserRecord): Promise<boolean> {
    if (!this.mailService.isConfigured() || !this.emailTemplateRenderer) {
      return false;
    }
    try {
      const rendered = this.emailTemplateRenderer.renderWelcome({
        lang: user.preferredLanguage,
        username: user.username,
        displayName: user.displayName,
      });
      const result = await this.mailService.send({
        to: user.email,
        subject: rendered.subject,
        text: rendered.text,
        html: rendered.html,
        audit: {
          category: "welcome",
          userId: user.id,
          language: user.preferredLanguage,
        },
      });
      if (result.delivered) {
        await this.userRepo.markWelcomeEmailSent(user.id, Date.now());
      }
      return result.delivered;
    } catch {
      /* Non-blocking: welcome email failure must not block a verified sign-in */
      return false;
    }
  }

  private async verifyCodeOrThrow(
    userId: number,
    purpose: AuthVerificationPurpose,
    rawCode: string
  ): Promise<void> {
    const repo = this.requireVerificationRepo();
    const now = Date.now();
    const cleanCode = rawCode.trim();
    const record = await repo.findLatestActive(userId, purpose, now);

    if (!record) {
      throw new ValidationError(
        "Este código expirou ou não é mais válido. Solicite um novo código.",
        undefined,
        "auth.error.verification_code_expired"
      );
    }

    if (record.attempts >= record.maxAttempts) {
      await repo.markConsumed(record.id, now);
      throw new ValidationError(
        "Número máximo de tentativas atingido. Solicite um novo código.",
        undefined,
        "auth.error.verification_code_max_attempts"
      );
    }

    const expectedHash = this.hashCode(userId, purpose, cleanCode);
    if (!this.timingSafeMatch(record.codeHash, expectedHash)) {
      const nextAttempts = await repo.incrementAttempts(record.id);
      if (nextAttempts >= record.maxAttempts) {
        await repo.markConsumed(record.id, now);
        throw new ValidationError(
          "Número máximo de tentativas atingido. Solicite um novo código.",
          undefined,
          "auth.error.verification_code_max_attempts"
        );
      }

      const remainingAttempts = Math.max(0, record.maxAttempts - nextAttempts);
      throw new ValidationError(
        `Código de 6 dígitos inválido. Você ainda tem ${remainingAttempts} tentativa(s).`,
        [{ name: "code", reason: "invalid_code" }],
        "auth.error.verification_code_invalid",
        { remainingAttempts },
        { remainingAttempts }
      );
    }

    const consumed = await repo.markConsumed(record.id, now);
    if (!consumed) {
      throw new ValidationError(
        "Este código expirou ou não é mais válido. Solicite um novo código.",
        undefined,
        "auth.error.verification_code_expired"
      );
    }
  }

  private async createAuthenticatedSession(
    user: UserRecord,
    fastLoginInput: boolean | undefined,
    meta: RequestClientMeta
  ): Promise<AuthLoginResult> {
    const fastLogin =
      fastLoginInput ?? (await this.userRepo.getFastLoginPreference(user.id));
    const durationHours = fastLogin ? this.fastHours : this.defaultHours;
    const ttlSeconds = durationHours * 3600;
    const now = Date.now();
    const expiresAt = now + ttlSeconds * 1000;
    const effectiveVersion = meta.version || this.defaultVersion;

    const { session, user: updatedUser } =
      await this.userRepo.createSessionAndRecordLogin({
        userId: user.id,
        proxyId: meta.proxy,
        ip: meta.ip,
        version: effectiveVersion,
        platform: meta.platform,
        userAgent: meta.userAgent,
        expiresAt,
        loginTime: now,
        fastLogin,
      });

    const effective = await this.roleRepo.getUserEffectivePermissions(user.id);
    const primaryRole = effective.primaryRole;
    const roleCode = primaryRole?.code ?? "member";
    const roleWeight = primaryRole?.weight ?? 10;

    await this.cache.setJson(
      CacheKeys.session(session.sessionUuid),
      {
        userId: updatedUser.id,
        username: updatedUser.username,
        email: updatedUser.email,
        plan: updatedUser.plan,
        roleId: updatedUser.roleId,
        roleCode,
        roleWeight,
        permissions: effective.permissions,
        roleExpiresAt: effective.nearestRoleExpiresAt ?? null,
        sessionId: session.id,
        sessionUuid: session.sessionUuid,
        expiresAt,
        loginTime: now,
      } satisfies CachedSessionPayload,
      ttlSeconds
    );

    const token = await this.jwtSigner.sign(
      {
        sub: String(updatedUser.id),
        jti: session.sessionUuid,
        username: updatedUser.username,
        role: roleCode,
      },
      ttlSeconds
    );

    return {
      token,
      expiresInSeconds: ttlSeconds,
      expiresAt,
      user: toSafeUserDto(updatedUser, primaryRole, effective.permissions),
      role: primaryRole
        ? {
            id: primaryRole.id,
            code: primaryRole.code,
            namePt: primaryRole.namePt,
            prefix: primaryRole.prefix,
            colorHex: primaryRole.colorHex,
            weight: primaryRole.weight,
            permissions: effective.permissions,
          }
        : null,
      session,
      permissions: effective.permissions,
    };
  }

  public async register(
    input: {
      username: string;
      email: string;
      password: string;
      displayName?: string;
      preferredLanguage?: string;
      fastLogin?: boolean;
    },
    meta: RequestClientMeta
  ): Promise<AuthRegisterResult> {
    const regRate = await this.cache.checkRateLimit(
      "auth_register",
      meta.ip || "unknown",
      5,
      3600
    );
    if (!regRate.allowed) {
      throw new RateLimitError();
    }

    const cleanUsername = input.username.trim().replace(/^@+/, "");
    const cleanEmail = input.email.trim().toLowerCase();

    const existingUsername =
      await this.userRepo.findByUsernameLower(cleanUsername);
    if (existingUsername) {
      throw new ConflictError(
        "auth.error.username_taken",
        "Este @usuário já está em uso por outra conta."
      );
    }

    const existingEmail = await this.userRepo.findByEmailLower(cleanEmail);
    if (existingEmail) {
      throw new ConflictError(
        "auth.error.email_taken",
        "Este endereço de e-mail já está cadastrado."
      );
    }

    const defaultRole = await this.roleRepo.findDefaultRole();
    if (!defaultRole) {
      throw new Error("Default role is not configured in database.");
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    let created: UserRecord;
    try {
      created = await this.userRepo.createWithDefaults({
        username: cleanUsername,
        displayName: input.displayName?.trim() || cleanUsername,
        email: cleanEmail,
        passwordHash,
        roleId: defaultRole.id,
        plan: "free",
        status: "pending_verification",
        ip: meta.ip,
        proxy: meta.proxy,
        version: meta.version || this.defaultVersion,
        platform: meta.platform,
        preferredLanguage: input.preferredLanguage ?? "pt-BR",
        fastLogin: input.fastLogin ?? true,
      });
    } catch (err) {
      if (extractPgErrorCode(err) === "23505") {
        throw new ConflictError(
          "auth.error.username_taken",
          "Este @usuário ou e-mail já está em uso."
        );
      }
      throw err;
    }

    if (this.verificationCodeRepo) {
      try {
        await this.issueAndSendCode({
          user: created,
          purpose: "email_verification",
          lang: input.preferredLanguage ?? created.preferredLanguage,
          ip: meta.ip || null,
          cooldownKey: cleanEmail,
        });
      } catch (err) {
        await this.userRepo.deleteUserById(created.id).catch(() => false);
        if (err instanceof ServiceUnavailableError) {
          throw err;
        }
        throw new ServiceUnavailableError(
          "error.mail_unavailable.detail",
          "Não foi possível enviar o e-mail de verificação. Tente novamente em instantes."
        );
      }
    }

    return {
      user: toSafeUserDto(created, defaultRole),
      requiresVerification: true,
      verificationExpiresInSeconds: this.verificationConfig.ttlSeconds,
      resendCooldownSeconds: this.verificationConfig.resendCooldownSeconds,
    };
  }

  public async login(
    input: {
      login: string;
      password: string;
      fastLogin?: boolean;
    },
    meta: RequestClientMeta
  ): Promise<AuthLoginResult> {
    const cleanIdentifier = input.login.trim().toLowerCase();
    const [ipLoginRate, accountLoginRate] = await Promise.all([
      this.cache.checkRateLimit(
        "auth_login_ip",
        meta.ip || "unknown",
        30,
        900
      ),
      this.cache.checkRateLimit(
        "auth_login_account",
        cleanIdentifier || "unknown",
        10,
        900
      ),
    ]);
    if (!ipLoginRate.allowed || !accountLoginRate.allowed) {
      throw new RateLimitError();
    }

    const user = await this.userRepo.findByUsernameOrEmail(input.login);
    if (!user) {
      await this.passwordHasher.compareDummy(input.password);
      throw new UnauthorizedError(
        "auth.error.invalid_credentials",
        "Usuário/e-mail ou senha incorretos."
      );
    }

    const validPassword = await this.passwordHasher.compare(
      input.password,
      user.passwordHash
    );
    if (!validPassword) {
      throw new UnauthorizedError(
        "auth.error.invalid_credentials",
        "Usuário/e-mail ou senha incorretos."
      );
    }

    if (user.status === "pending_verification") {
      throw new EmailNotVerifiedError(user.email);
    }

    if (user.status !== "active") {
      throw new ForbiddenError(
        "auth.error.account_inactive",
        "Sua conta está bloqueada, suspensa ou inativa."
      );
    }

    return this.createAuthenticatedSession(user, input.fastLogin, meta);
  }

  public async verifyEmail(
    input: {
      email: string;
      code: string;
      fastLogin?: boolean;
    },
    meta: RequestClientMeta
  ): Promise<AuthLoginResult> {
    const cleanEmail = input.email.trim().toLowerCase();
    const [ipRate, emailRate] = await Promise.all([
      this.cache.checkRateLimit(
        "auth_verify_ip",
        meta.ip || "unknown",
        20,
        900
      ),
      this.cache.checkRateLimit(
        "auth_verify_email",
        cleanEmail || "unknown",
        10,
        900
      ),
    ]);
    if (!ipRate.allowed || !emailRate.allowed) {
      throw new RateLimitError();
    }

    const user = await this.userRepo.findByEmailLower(cleanEmail);
    if (!user) {
      throw new ValidationError(
        "Este código expirou ou não é mais válido. Solicite um novo código.",
        undefined,
        "auth.error.verification_code_expired"
      );
    }

    if (user.status === "active") {
      throw new ConflictError(
        "auth.error.email_already_verified",
        "Este e-mail já foi verificado anteriormente."
      );
    }

    if (user.status !== "pending_verification") {
      throw new ForbiddenError(
        "auth.error.account_inactive",
        "Sua conta está bloqueada, suspensa ou inativa."
      );
    }

    await this.verifyCodeOrThrow(user.id, "email_verification", input.code);
    const verifiedAt = Date.now();
    const activatedUser = await this.userRepo.markEmailVerified(user.id, verifiedAt);
    const loginResult = await this.createAuthenticatedSession(
      activatedUser,
      input.fastLogin,
      meta
    );

    if (!activatedUser.welcomeEmailSentAt) {
      void this.sendWelcomeEmailNonBlocking(activatedUser);
    }
    return loginResult;
  }

  public async resendVerificationCode(
    input: {
      email: string;
      preferredLanguage?: string;
    },
    meta: RequestClientMeta
  ): Promise<VerificationCodeDispatchResult> {
    const cleanEmail = input.email.trim().toLowerCase();
    const user = await this.userRepo.findByEmailLower(cleanEmail);

    await this.enforceSendRateAndCooldown(
      "email_verification",
      cleanEmail,
      meta.ip || "unknown",
      user?.id
    );

    if (user && user.status === "pending_verification") {
      await this.issueAndSendCode({
        user,
        purpose: "email_verification",
        lang: input.preferredLanguage ?? user.preferredLanguage,
        ip: meta.ip || null,
        cooldownKey: cleanEmail,
      });
    } else {
      await this.setCooldown("email_verification", cleanEmail);
    }

    return {
      sent: true,
      expiresInSeconds: this.verificationConfig.ttlSeconds,
      resendCooldownSeconds: this.verificationConfig.resendCooldownSeconds,
    };
  }

  public async requestPasswordReset(
    input: {
      email: string;
      preferredLanguage?: string;
    },
    meta: RequestClientMeta
  ): Promise<VerificationCodeDispatchResult> {
    const cleanEmail = input.email.trim().toLowerCase();
    const user = await this.userRepo.findByEmailLower(cleanEmail);

    await this.enforceSendRateAndCooldown(
      "password_reset",
      cleanEmail,
      meta.ip || "unknown",
      user?.id
    );

    if (
      user &&
      (user.status === "active" || user.status === "pending_verification")
    ) {
      await this.issueAndSendCode({
        user,
        purpose: "password_reset",
        lang: input.preferredLanguage ?? user.preferredLanguage,
        ip: meta.ip || null,
        cooldownKey: cleanEmail,
      });
    } else {
      await this.setCooldown("password_reset", cleanEmail);
    }

    return {
      sent: true,
      expiresInSeconds: this.verificationConfig.ttlSeconds,
      resendCooldownSeconds: this.verificationConfig.resendCooldownSeconds,
    };
  }

  public async resetPassword(
    input: {
      email: string;
      code: string;
      newPassword: string;
    },
    meta: RequestClientMeta
  ): Promise<{ reset: boolean; revokedSessionsCount: number }> {
    const cleanEmail = input.email.trim().toLowerCase();
    const [ipRate, emailRate] = await Promise.all([
      this.cache.checkRateLimit(
        "auth_reset_ip",
        meta.ip || "unknown",
        20,
        900
      ),
      this.cache.checkRateLimit(
        "auth_reset_email",
        cleanEmail || "unknown",
        10,
        900
      ),
    ]);
    if (!ipRate.allowed || !emailRate.allowed) {
      throw new RateLimitError();
    }

    const user = await this.userRepo.findByEmailLower(cleanEmail);
    if (!user) {
      throw new ValidationError(
        "Este código expirou ou não é mais válido. Solicite um novo código.",
        undefined,
        "auth.error.verification_code_expired"
      );
    }

    if (user.status !== "active" && user.status !== "pending_verification") {
      throw new ForbiddenError(
        "auth.error.account_inactive",
        "Sua conta está bloqueada, suspensa ou inativa."
      );
    }

    await this.verifyCodeOrThrow(user.id, "password_reset", input.code);

    const now = Date.now();
    const newHash = await this.passwordHasher.hash(input.newPassword);
    await this.userRepo.updatePasswordHash({
      userId: user.id,
      passwordHash: newHash,
      updatedAt: now,
    });

    if (user.status === "pending_verification" || user.emailVerifiedAt == null) {
      await this.userRepo.markEmailVerified(user.id, now);
    }

    const revokedUuids = await this.sessionRepo.revokeAllForUser(user.id, now);
    await Promise.all(
      revokedUuids.map((uuid) => this.cache.del(CacheKeys.session(uuid)))
    );

    return {
      reset: true,
      revokedSessionsCount: revokedUuids.length,
    };
  }

  public async requestAccountRecovery(
    input: {
      identifier: string;
      preferredLanguage?: string;
    },
    meta: RequestClientMeta
  ): Promise<VerificationCodeDispatchResult> {
    const cleanIdentifier = input.identifier
      .trim()
      .replace(/^@+/, "")
      .toLowerCase();
    const user = await this.userRepo.findByUsernameOrEmail(input.identifier);
    const cooldownKey = user?.email.toLowerCase() ?? cleanIdentifier;

    await this.enforceSendRateAndCooldown(
      "account_recovery",
      cooldownKey,
      meta.ip || "unknown",
      user?.id
    );

    if (
      user &&
      (user.status === "active" || user.status === "pending_verification")
    ) {
      await this.issueAndSendCode({
        user,
        purpose: "account_recovery",
        lang: input.preferredLanguage ?? user.preferredLanguage,
        ip: meta.ip || null,
        cooldownKey,
      });
    } else {
      await this.setCooldown("account_recovery", cooldownKey);
    }

    return {
      sent: true,
      expiresInSeconds: this.verificationConfig.ttlSeconds,
      resendCooldownSeconds: this.verificationConfig.resendCooldownSeconds,
    };
  }

  public async confirmAccountRecovery(
    input: {
      identifier: string;
      code: string;
      newPassword?: string;
      fastLogin?: boolean;
    },
    meta: RequestClientMeta
  ): Promise<AuthLoginResult> {
    const cleanIdentifier = input.identifier
      .trim()
      .replace(/^@+/, "")
      .toLowerCase();
    const [ipRate, targetRate] = await Promise.all([
      this.cache.checkRateLimit(
        "auth_recovery_confirm_ip",
        meta.ip || "unknown",
        20,
        900
      ),
      this.cache.checkRateLimit(
        "auth_recovery_confirm_target",
        cleanIdentifier || "unknown",
        10,
        900
      ),
    ]);
    if (!ipRate.allowed || !targetRate.allowed) {
      throw new RateLimitError();
    }

    const user = await this.userRepo.findByUsernameOrEmail(input.identifier);
    if (!user) {
      throw new ValidationError(
        "Este código expirou ou não é mais válido. Solicite um novo código.",
        undefined,
        "auth.error.verification_code_expired"
      );
    }

    if (user.status !== "active" && user.status !== "pending_verification") {
      throw new ForbiddenError(
        "auth.error.account_inactive",
        "Sua conta está bloqueada, suspensa ou inativa."
      );
    }

    await this.verifyCodeOrThrow(user.id, "account_recovery", input.code);

    const now = Date.now();
    let activeUser = user;
    let activatedNow = false;

    if (input.newPassword) {
      const newHash = await this.passwordHasher.hash(input.newPassword);
      await this.userRepo.updatePasswordHash({
        userId: user.id,
        passwordHash: newHash,
        updatedAt: now,
      });
      activeUser = { ...activeUser, passwordHash: newHash };
    }

    if (user.status === "pending_verification" || user.emailVerifiedAt == null) {
      const verified = await this.userRepo.markEmailVerified(user.id, now);
      activeUser = {
        ...activeUser,
        status: verified.status,
        emailVerifiedAt: verified.emailVerifiedAt,
      };
      activatedNow = user.status === "pending_verification";
    }

    const revokedUuids = await this.sessionRepo.revokeAllForUser(user.id, now);
    await Promise.all(
      revokedUuids.map((uuid) => this.cache.del(CacheKeys.session(uuid)))
    );

    const result = await this.createAuthenticatedSession(
      activeUser,
      input.fastLogin,
      meta
    );

    if (activatedNow || !activeUser.welcomeEmailSentAt) {
      void this.sendWelcomeEmailNonBlocking(activeUser);
    }

    return result;
  }

  public async requestAuthenticatedEmailVerification(
    userId: number,
    meta: RequestClientMeta,
    preferredLanguage?: string
  ): Promise<VerificationCodeDispatchResult> {
    const user = await this.userRepo.findById(userId);
    if (!user || user.status !== "active") {
      throw new ForbiddenError(
        "auth.error.account_inactive",
        "Sua conta está bloqueada, suspensa ou inativa."
      );
    }

    if (user.emailVerifiedAt != null) {
      throw new ConflictError(
        "auth.error.email_already_verified",
        "Este e-mail já foi verificado anteriormente."
      );
    }

    const cleanEmail = user.email.trim().toLowerCase();
    await this.enforceSendRateAndCooldown(
      "email_verification",
      cleanEmail,
      meta.ip || "unknown",
      user.id
    );

    await this.issueAndSendCode({
      user,
      purpose: "email_verification",
      lang: preferredLanguage ?? user.preferredLanguage,
      ip: meta.ip || null,
      cooldownKey: cleanEmail,
    });

    return {
      sent: true,
      expiresInSeconds: this.verificationConfig.ttlSeconds,
      resendCooldownSeconds: this.verificationConfig.resendCooldownSeconds,
    };
  }

  public async confirmAuthenticatedEmailVerification(
    userId: number,
    code: string,
    meta: RequestClientMeta
  ): Promise<{ user: SafeUserDto; welcomeEmailSent: boolean }> {
    const user = await this.userRepo.findById(userId);
    if (!user || user.status !== "active") {
      throw new ForbiddenError(
        "auth.error.account_inactive",
        "Sua conta está bloqueada, suspensa ou inativa."
      );
    }

    if (user.emailVerifiedAt != null) {
      throw new ConflictError(
        "auth.error.email_already_verified",
        "Este e-mail já foi verificado anteriormente."
      );
    }

    const cleanEmail = user.email.trim().toLowerCase();
    const [ipRate, emailRate] = await Promise.all([
      this.cache.checkRateLimit(
        "auth_verify_ip",
        meta.ip || "unknown",
        20,
        900
      ),
      this.cache.checkRateLimit(
        "auth_verify_email",
        cleanEmail || "unknown",
        10,
        900
      ),
    ]);
    if (!ipRate.allowed || !emailRate.allowed) {
      throw new RateLimitError();
    }

    await this.verifyCodeOrThrow(user.id, "email_verification", code);

    const now = Date.now();
    const updatedUser = await this.userRepo.markEmailVerified(user.id, now);
    const effective = await this.roleRepo.getUserEffectivePermissions(user.id);

    let welcomeEmailSent = false;
    if (!updatedUser.welcomeEmailSentAt) {
      welcomeEmailSent = await this.sendWelcomeEmailNonBlocking(updatedUser);
    }

    return {
      user: toSafeUserDto(
        updatedUser,
        effective.primaryRole,
        effective.permissions
      ),
      welcomeEmailSent,
    };
  }

  public async pruneExpiredVerificationCodes(): Promise<number> {
    if (!this.verificationCodeRepo) return 0;
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    return this.verificationCodeRepo.deleteExpired(cutoff);
  }

  public async logout(sessionUuid: string): Promise<boolean> {
    const revoked = await this.sessionRepo.revokeByUuid(sessionUuid, Date.now());
    await this.cache.del(CacheKeys.session(sessionUuid));
    return revoked;
  }

  public async validateSession(
    sessionUuid: string
  ): Promise<AuthenticatedUser | null> {
    const cacheKey = CacheKeys.session(sessionUuid);
    const cached = await this.cache.getJson<CachedSessionPayload>(cacheKey);
    const now = Date.now();

    if (cached) {
      const roleExpired =
        typeof cached.roleExpiresAt === "number" && cached.roleExpiresAt <= now;
      if (cached.expiresAt > now && !roleExpired) {
        return {
          id: cached.userId,
          username: cached.username,
          email: cached.email,
          plan: cached.plan,
          roleId: cached.roleId,
          roleCode: cached.roleCode,
          roleWeight: cached.roleWeight,
          permissions: cached.permissions,
          sessionId: cached.sessionId,
          sessionUuid: cached.sessionUuid,
        };
      }
      await this.cache.del(cacheKey);
      if (cached.expiresAt <= now) {
        return null;
      }
    }

    const session = await this.sessionRepo.findByUuid(sessionUuid);
    if (!session || session.status !== "active" || session.expiresAt <= now) {
      return null;
    }

    const user = await this.userRepo.findById(session.userId);
    if (!user || user.status !== "active") {
      return null;
    }

    const effective = await this.roleRepo.getUserEffectivePermissions(user.id);
    const roleCode = effective.primaryRole?.code ?? "member";
    const roleWeight = effective.primaryRole?.weight ?? 10;
    const remainingTtl = Math.max(
      1,
      Math.floor((session.expiresAt - now) / 1000)
    );

    await this.cache.setJson(
      cacheKey,
      {
        userId: user.id,
        username: user.username,
        email: user.email,
        plan: user.plan,
        roleId: user.roleId,
        roleCode,
        roleWeight,
        permissions: effective.permissions,
        roleExpiresAt: effective.nearestRoleExpiresAt ?? null,
        sessionId: session.id,
        sessionUuid: session.sessionUuid,
        expiresAt: session.expiresAt,
        loginTime: session.loginTime,
      } satisfies CachedSessionPayload,
      remainingTtl
    );

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      plan: user.plan,
      roleId: user.roleId,
      roleCode,
      roleWeight,
      permissions: effective.permissions,
      sessionId: session.id,
      sessionUuid: session.sessionUuid,
    };
  }
}
