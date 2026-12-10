import type { RoadNetworkConfig } from "./config.js";

export interface AuthenticatedUser {
  id: number;
  username: string;
  email: string;
  plan: string;
  roleId: number;
  roleCode: string;
  roleWeight?: number;
  permissions: string[];
  sessionId: number;
  sessionUuid: string;
}

export interface ITokenVerifier {
  verifyToken(rawToken: string): Promise<AuthenticatedUser | null>;
  verifyRequest(authorizationHeader?: string): Promise<AuthenticatedUser | null>;
}

export interface IJwtSigner {
  sign(
    payload: { sub: string; jti: string; username: string; role: string },
    expiresInSeconds: number
  ): Promise<string> | string;
}

export interface IPasswordHasher {
  hash(plain: string): Promise<string>;
  compare(plain: string, hashed: string): Promise<boolean>;
  compareDummy(plain: string): Promise<void>;
}

export interface MessageEnvelope<T = unknown> {
  ok: true;
  code: string;
  messageKey: string;
  message: string;
  data: T;
  timestamp: number;
}

export interface IMessageResponseBuilder {
  build<T>(params: {
    code: string;
    messageKey: string;
    data: T;
    lang?: string;
    messageParams?: Record<string, string | number>;
    fallback?: string;
  }): MessageEnvelope<T>;
}

export interface RequestClientMeta {
  ip: string;
  proxy: string | null;
  version: string;
  platform: string;
  userAgent: string | null;
}

export interface ErrorAuditContext {
  userId?: number | null;
  requestUrl?: string;
  method?: string;
  statusCode?: number;
  code?: string;
  extra?: Record<string, unknown>;
}

export interface IErrorAuditor {
  logError(error: unknown, context?: ErrorAuditContext): Promise<string>;
}

export interface PlanarPointContract {
  x: number;
  y: number;
}

export interface RoadPathContract {
  points: PlanarPointContract[];
  roadDistance: number;
  usedDirectFallback: boolean;
}

export interface RouteStopContract {
  id: number;
  x: number;
  y: number;
}

export interface PlannedRoadRouteContract {
  orderedIds: number[];
  roadPoints: PlanarPointContract[];
  totalRoadDistance: number;
  estimatedDriveSeconds: number;
  usedDirectFallback: boolean;
}

export interface CorridorSuggestionContract {
  id: number;
  distanceToRoute: number;
}

export interface IRoadRouter {
  findShortestPath(
    start: PlanarPointContract,
    end: PlanarPointContract
  ): RoadPathContract;
  planRoute(input: {
    stops: readonly RouteStopContract[];
    startPoint?: PlanarPointContract;
    optimizeOrder?: boolean;
  }): PlannedRoadRouteContract;
  findNearbyAlongRoute(
    polyline: readonly PlanarPointContract[],
    candidates: readonly RouteStopContract[],
    corridorRadius?: number,
    maxSuggestions?: number
  ): CorridorSuggestionContract[];
}

export type RoadNetworkContractRef = RoadNetworkConfig;
