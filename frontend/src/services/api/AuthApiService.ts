import type {
  ApiEnvelopeDto,
  AuthUserDto,
  LoginResponseDto,
  PaginationMetaDto,
  RegisterResponseDto,
  ResetPasswordResponseDto,
  UserPreferencesDto,
  UserSessionDto,
  VerificationCodeDispatchDto,
} from "@/types/config";
import { HttpClient } from "./HttpClient";

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
  passwordConfirmation?: string;
  displayName?: string;
  preferredLanguage?: string;
  fastLogin?: boolean;
  website?: string;
  turnstileToken?: string;
}

export interface LoginPayload {
  login: string;
  password: string;
  fastLogin?: boolean;
  website?: string;
  turnstileToken?: string;
}

export interface VerifyEmailPayload {
  email: string;
  code: string;
  fastLogin?: boolean;
  website?: string;
  turnstileToken?: string;
}

export interface ResendVerificationPayload {
  email: string;
  preferredLanguage?: string;
  website?: string;
  turnstileToken?: string;
}

export interface ForgotPasswordPayload {
  email: string;
  preferredLanguage?: string;
  website?: string;
  turnstileToken?: string;
}

export interface ResetPasswordPayload {
  email: string;
  code: string;
  newPassword: string;
  newPasswordConfirmation?: string;
  website?: string;
  turnstileToken?: string;
}

export interface AccountRecoveryRequestPayload {
  identifier: string;
  preferredLanguage?: string;
  website?: string;
  turnstileToken?: string;
}

export interface AccountRecoveryConfirmPayload {
  identifier: string;
  code: string;
  newPassword?: string;
  newPasswordConfirmation?: string;
  fastLogin?: boolean;
  website?: string;
  turnstileToken?: string;
}

/**
 * POO REST API service for optional user authentication & session lifecycle.
 */
export class AuthApiService {
  private readonly httpClient: HttpClient;

  constructor(httpClient: HttpClient = new HttpClient()) {
    this.httpClient = httpClient;
  }

  public async register(
    payload: RegisterPayload,
    lang?: string
  ): Promise<RegisterResponseDto> {
    const res = await this.httpClient.post<ApiEnvelopeDto<RegisterResponseDto>>(
      "/v1/public/auth/register",
      payload,
      lang ? { headers: { "x-language": lang } } : undefined
    );
    return res.data;
  }

  public async login(
    payload: LoginPayload,
    lang?: string
  ): Promise<LoginResponseDto> {
    const res = await this.httpClient.post<ApiEnvelopeDto<LoginResponseDto>>(
      "/v1/public/auth/login",
      payload,
      lang ? { headers: { "x-language": lang } } : undefined
    );
    return res.data;
  }

  public async verifyEmail(
    payload: VerifyEmailPayload,
    lang?: string
  ): Promise<LoginResponseDto> {
    const res = await this.httpClient.post<ApiEnvelopeDto<LoginResponseDto>>(
      "/v1/public/auth/verify-email",
      payload,
      lang ? { headers: { "x-language": lang } } : undefined
    );
    return res.data;
  }

  public async resendVerification(
    payload: ResendVerificationPayload,
    lang?: string
  ): Promise<VerificationCodeDispatchDto> {
    const res = await this.httpClient.post<
      ApiEnvelopeDto<VerificationCodeDispatchDto>
    >(
      "/v1/public/auth/resend-verification",
      payload,
      lang ? { headers: { "x-language": lang } } : undefined
    );
    return res.data;
  }

  public async forgotPassword(
    payload: ForgotPasswordPayload,
    lang?: string
  ): Promise<VerificationCodeDispatchDto> {
    const res = await this.httpClient.post<
      ApiEnvelopeDto<VerificationCodeDispatchDto>
    >(
      "/v1/public/auth/forgot-password",
      payload,
      lang ? { headers: { "x-language": lang } } : undefined
    );
    return res.data;
  }

  public async resetPassword(
    payload: ResetPasswordPayload,
    lang?: string
  ): Promise<ResetPasswordResponseDto> {
    const res = await this.httpClient.post<
      ApiEnvelopeDto<ResetPasswordResponseDto>
    >(
      "/v1/public/auth/reset-password",
      payload,
      lang ? { headers: { "x-language": lang } } : undefined
    );
    return res.data;
  }

  public async requestAccountRecovery(
    payload: AccountRecoveryRequestPayload,
    lang?: string
  ): Promise<VerificationCodeDispatchDto> {
    const res = await this.httpClient.post<
      ApiEnvelopeDto<VerificationCodeDispatchDto>
    >(
      "/v1/public/auth/recover-account/request",
      payload,
      lang ? { headers: { "x-language": lang } } : undefined
    );
    return res.data;
  }

  public async confirmAccountRecovery(
    payload: AccountRecoveryConfirmPayload,
    lang?: string
  ): Promise<LoginResponseDto> {
    const res = await this.httpClient.post<ApiEnvelopeDto<LoginResponseDto>>(
      "/v1/public/auth/recover-account/confirm",
      payload,
      lang ? { headers: { "x-language": lang } } : undefined
    );
    return res.data;
  }

  public async getCsrfToken(): Promise<string> {
    const res = await this.httpClient.get<ApiEnvelopeDto<{ csrfToken: string }>>(
      "/v1/public/auth/csrf"
    );
    return res.data.csrfToken;
  }

  public async requestMyEmailVerification(
    lang?: string,
    bearerToken?: string
  ): Promise<VerificationCodeDispatchDto> {
    const res = await this.httpClient.post<
      ApiEnvelopeDto<VerificationCodeDispatchDto>
    >(
      "/v1/me/email/request-verification",
      lang ? { preferredLanguage: lang } : {},
      {
        ...(bearerToken ? { bearerToken } : {}),
        ...(lang ? { headers: { "x-language": lang } } : {}),
      }
    );
    return res.data;
  }

  public async confirmMyEmailVerification(
    code: string,
    lang?: string,
    bearerToken?: string
  ): Promise<{ user: AuthUserDto; welcomeEmailSent: boolean }> {
    const res = await this.httpClient.post<
      ApiEnvelopeDto<{ user: AuthUserDto; welcomeEmailSent: boolean }>
    >(
      "/v1/me/email/confirm-verification",
      { code },
      {
        ...(bearerToken ? { bearerToken } : {}),
        ...(lang ? { headers: { "x-language": lang } } : {}),
      }
    );
    return res.data;
  }

  public async logout(bearerToken?: string): Promise<void> {
    await this.httpClient.post("/v1/auth/logout", undefined, { bearerToken });
  }

  public async getMe(
    bearerToken?: string,
    options?: { suppressUnauthorizedHandler?: boolean }
  ): Promise<AuthUserDto> {
    const res = await this.httpClient.get<ApiEnvelopeDto<{ user: AuthUserDto }>>(
      "/v1/me",
      {
        bearerToken,
        suppressUnauthorizedHandler: options?.suppressUnauthorizedHandler,
      }
    );
    return res.data.user;
  }

  public async getPreferences(bearerToken?: string): Promise<{
    preferences: UserPreferencesDto;
    preferredLanguage: string;
  }> {
    const res = await this.httpClient.get<
      ApiEnvelopeDto<{
        preferences: UserPreferencesDto;
        preferredLanguage: string;
      }>
    >("/v1/me/preferences", { bearerToken });
    return res.data;
  }

  public async updatePreferences(
    bearerToken: string | undefined,
    payload: {
      preferredLanguage?: "pt-BR" | "en-US";
      hideFoundPins?: boolean;
      fastLogin?: boolean;
      defaultMapLayer?: string;
    }
  ): Promise<AuthUserDto> {
    const res = await this.httpClient.patch<
      ApiEnvelopeDto<{ user: AuthUserDto }>
    >("/v1/me/preferences", payload, { bearerToken });
    return res.data.user;
  }

  public async updateProfile(
    bearerToken: string | undefined,
    payload: {
      displayName?: string;
      username?: string;
      email?: string;
      avatarUrl?: string | null;
    }
  ): Promise<AuthUserDto> {
    const res = await this.httpClient.patch<
      ApiEnvelopeDto<{ user: AuthUserDto }>
    >("/v1/me/profile", payload, { bearerToken });
    return res.data.user;
  }

  public async changePassword(
    bearerToken: string | undefined,
    payload: { currentPassword: string; newPassword: string }
  ): Promise<void> {
    await this.httpClient.patch("/v1/me/password", payload, { bearerToken });
  }

  public async listSessions(
    bearerToken?: string,
    options?: { page?: number; limit?: number }
  ): Promise<{
    sessions: UserSessionDto[];
    pagination?: PaginationMetaDto;
  }> {
    const params = new URLSearchParams();
    if (options?.page) params.set("page", String(options.page));
    if (options?.limit) params.set("limit", String(options.limit));
    const qs = params.toString();
    const res = await this.httpClient.get<
      ApiEnvelopeDto<{
        sessions: UserSessionDto[];
        pagination?: PaginationMetaDto;
      }>
    >(qs ? `/v1/me/sessions?${qs}` : "/v1/me/sessions", { bearerToken });
    return res.data;
  }

  public async revokeSession(
    bearerToken: string | undefined,
    sessionId: number
  ): Promise<void> {
    await this.httpClient.delete(`/v1/me/sessions/${sessionId}`, {
      bearerToken,
    });
  }

  public async revokeOtherSessions(
    bearerToken?: string
  ): Promise<{ revokedCount: number }> {
    const res = await this.httpClient.delete<
      ApiEnvelopeDto<{ revokedCount: number }>
    >("/v1/me/sessions", { bearerToken });
    return res.data;
  }

  public async exportMyData(
    bearerToken?: string
  ): Promise<Record<string, unknown>> {
    const res = await this.httpClient.get<
      ApiEnvelopeDto<{ exportData: Record<string, unknown> }>
    >("/v1/me/export", { bearerToken });
    return res.data.exportData;
  }

  public async deleteMyAccount(
    bearerToken: string | undefined,
    confirmation: { username: string; email: string; password: string }
  ): Promise<void> {
    await this.httpClient.post(
      "/v1/me/delete",
      confirmation,
      { bearerToken }
    );
  }
}
