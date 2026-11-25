import type {
  ApiEnvelopeDto,
  AuthUserDto,
  LoginResponseDto,
} from "@/types/config";
import { HttpClient } from "./HttpClient";

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
  displayName?: string;
  preferredLanguage?: string;
  fastLogin?: boolean;
}

export interface LoginPayload {
  login: string;
  password: string;
  fastLogin?: boolean;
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
  ): Promise<AuthUserDto> {
    const res = await this.httpClient.post<ApiEnvelopeDto<{ user: AuthUserDto }>>(
      "/v1/public/auth/register",
      payload,
      lang ? { headers: { "x-language": lang } } : undefined
    );
    return res.data.user;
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

  public async logout(bearerToken: string): Promise<void> {
    await this.httpClient.post("/v1/auth/logout", undefined, { bearerToken });
  }

  public async getMe(bearerToken: string): Promise<AuthUserDto> {
    const res = await this.httpClient.get<ApiEnvelopeDto<{ user: AuthUserDto }>>(
      "/v1/me",
      { bearerToken }
    );
    return res.data.user;
  }

  public async updatePreferences(
    bearerToken: string,
    payload: { preferredLanguage?: "pt-BR" | "en-US"; hideFoundPins?: boolean }
  ): Promise<AuthUserDto> {
    const res = await this.httpClient.patch<
      ApiEnvelopeDto<{ user: AuthUserDto }>
    >("/v1/me/preferences", payload, { bearerToken });
    return res.data.user;
  }

  public async updateProfile(
    bearerToken: string,
    payload: { displayName: string }
  ): Promise<AuthUserDto> {
    const res = await this.httpClient.patch<
      ApiEnvelopeDto<{ user: AuthUserDto }>
    >("/v1/me/profile", payload, { bearerToken });
    return res.data.user;
  }

  public async changePassword(
    bearerToken: string,
    payload: { currentPassword: string; newPassword: string }
  ): Promise<void> {
    await this.httpClient.patch("/v1/me/password", payload, { bearerToken });
  }

  public async exportMyData(
    bearerToken: string
  ): Promise<Record<string, unknown>> {
    const res = await this.httpClient.get<
      ApiEnvelopeDto<{ exportData: Record<string, unknown> }>
    >("/v1/me/export", { bearerToken });
    return res.data.exportData;
  }

  public async deleteMyAccount(
    bearerToken: string,
    password: string
  ): Promise<void> {
    await this.httpClient.delete("/v1/me", {
      bearerToken,
      body: { password },
    });
  }
}
