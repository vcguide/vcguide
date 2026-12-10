import { AdminApiService } from "./AdminApiService";
import { AuthApiService } from "./AuthApiService";
import { ChecklistApiService } from "./ChecklistApiService";
import { EasterEggApiService } from "./EasterEggApiService";
import { FashionApiService } from "./FashionApiService";
import { HttpClient } from "./HttpClient";
import { MapApiService } from "./MapApiService";
import { PersonalNoteApiService } from "./PersonalNoteApiService";
import { ProgressApiService } from "./ProgressApiService";
import { PublicApiService } from "./PublicApiService";
import { VehicleApiService } from "./VehicleApiService";

export const httpClient = new HttpClient();
export const publicApi = new PublicApiService(httpClient);
export const mapApi = new MapApiService(httpClient);
export const authApi = new AuthApiService(httpClient);
export const checklistApi = new ChecklistApiService(httpClient);
export const adminApi = new AdminApiService(httpClient);
export const fashionApi = new FashionApiService(httpClient);
export const vehicleApi = new VehicleApiService(httpClient);
export const easterEggApi = new EasterEggApiService(httpClient);
export const personalNoteApi = new PersonalNoteApiService(httpClient);
export const progressApi = new ProgressApiService(httpClient);

export type {
  AccountRecoveryConfirmPayload,
  AccountRecoveryRequestPayload,
  ForgotPasswordPayload,
  LoginPayload,
  RegisterPayload,
  ResendVerificationPayload,
  ResetPasswordPayload,
  VerifyEmailPayload,
} from "./AuthApiService";
