import { AdminApiService } from "./AdminApiService";
import { AuthApiService } from "./AuthApiService";
import { ChecklistApiService } from "./ChecklistApiService";
import { HttpClient } from "./HttpClient";
import { MapApiService } from "./MapApiService";
import { PublicApiService } from "./PublicApiService";

export const httpClient = new HttpClient();
export const publicApi = new PublicApiService(httpClient);
export const mapApi = new MapApiService(httpClient);
export const authApi = new AuthApiService(httpClient);
export const checklistApi = new ChecklistApiService(httpClient);
export const adminApi = new AdminApiService(httpClient);
