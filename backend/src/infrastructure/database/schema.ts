import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  bigserial,
  boolean,
  check,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  unique,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import type { IpHistoryEntry } from "../../domain/interfaces/index.js";

const epochMsNowDefault = sql`(extract(epoch from now()) * 1000)::bigint`;

/**
 * Extensible RBAC roles table (`BIGSERIAL` numeric PK + `BIGINT` epoch ms).
 */
export const roles = pgTable(
  "roles",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    code: varchar("code", { length: 50 }).notNull().unique(),
    namePt: varchar("name_pt", { length: 100 }).notNull(),
    nameEn: varchar("name_en", { length: 100 }),
    prefix: varchar("prefix", { length: 40 }).notNull().default(""),
    colorHex: varchar("color_hex", { length: 16 }).notNull().default("#94a3b8"),
    weight: integer("weight").notNull().default(10),
    permissions: jsonb("permissions").$type<string[]>().notNull().default([]),
    isSystem: boolean("is_system").notNull().default(false),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    updatedAt: bigint("updated_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [index("idx_roles_weight").on(table.weight)]
);

/**
 * Core user accounts (`id BIGSERIAL` 1, 2, 3...; case-insensitive unique `@username` & `email`).
 */
export const users = pgTable(
  "users",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    username: varchar("username", { length: 30 }).notNull(),
    displayName: varchar("display_name", { length: 100 }),
    email: varchar("email", { length: 255 }).notNull(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    roleId: bigint("role_id", { mode: "number" })
      .notNull()
      .references(() => roles.id, { onDelete: "restrict" }),
    plan: varchar("plan", { length: 32 }).notNull().default("free"),
    status: varchar("status", { length: 24 }).notNull().default("active"),
    firstLogin: bigint("first_login", { mode: "number" }),
    lastLogin: bigint("last_login", { mode: "number" }),
    firstIp: varchar("first_ip", { length: 45 }).notNull(),
    lastIp: varchar("last_ip", { length: 45 }).notNull(),
    registeredIp: varchar("registered_ip", { length: 45 }).notNull(),
    ipHistory: jsonb("ip_history").$type<IpHistoryEntry[]>().notNull().default([]),
    firstProxy: varchar("first_proxy", { length: 120 }),
    lastProxy: varchar("last_proxy", { length: 120 }),
    firstVersion: varchar("first_version", { length: 32 }).notNull(),
    lastVersion: varchar("last_version", { length: 32 }).notNull(),
    firstPlatform: varchar("first_platform", { length: 32 }).notNull(),
    lastPlatform: varchar("last_platform", { length: 32 }).notNull(),
    lastSessionId: bigint("last_session_id", { mode: "number" }),
    preferredLanguage: varchar("preferred_language", { length: 10 })
      .notNull()
      .default("pt-BR"),
    avatarUrl: text("avatar_url"),
    registeredAt: bigint("registered_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    updatedAt: bigint("updated_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check("chk_users_plan", sql`${table.plan} IN ('free', 'vip', 'administration')`),
    check(
      "chk_users_status",
      sql`${table.status} IN ('active', 'pending_verification', 'suspended', 'banned', 'deleted')`
    ),
    foreignKey({
      name: "fk_users_last_session",
      columns: [table.lastSessionId],
      foreignColumns: [usersSessions.id],
    }).onDelete("set null"),
    uniqueIndex("uq_users_username_lower").on(sql`LOWER(${table.username})`),
    uniqueIndex("uq_users_email_lower").on(sql`LOWER(${table.email})`),
    index("idx_users_role_id").on(table.roleId),
    index("idx_users_status_plan").on(table.status, table.plan),
    index("idx_users_created_at").on(table.createdAt.desc()),
  ]
);

/**
 * User login sessions (`BIGSERIAL` PK + opaque `session_uuid` for JWT `jti` & Redis key).
 */
export const usersSessions = pgTable(
  "users_sessions",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    sessionUuid: varchar("session_uuid", { length: 36 })
      .notNull()
      .unique()
      .default(sql`gen_random_uuid()::text`),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references((): AnyPgColumn => users.id, { onDelete: "cascade" }),
    proxyId: varchar("proxy_id", { length: 120 }),
    loginTime: bigint("login_time", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    logoutTime: bigint("logout_time", { mode: "number" }),
    duration: bigint("duration", { mode: "number" }),
    status: varchar("status", { length: 20 }).notNull().default("active"),
    ip: varchar("ip", { length: 45 }).notNull(),
    version: varchar("version", { length: 32 }).notNull(),
    platform: varchar("platform", { length: 32 }).notNull(),
    userAgent: varchar("user_agent", { length: 255 }),
    expiresAt: bigint("expires_at", { mode: "number" }).notNull(),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    updatedAt: bigint("updated_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check("chk_users_sessions_status", sql`${table.status} IN ('active', 'expired', 'revoked')`),
    index("idx_users_sessions_user_status").on(table.userId, table.status),
    index("idx_users_sessions_user_login").on(table.userId, table.loginTime.desc()),
    index("idx_users_sessions_expires_at").on(table.expiresAt),
    index("idx_users_sessions_status_expires").on(table.status, table.expiresAt),
  ]
);

export const usersPreferences = pgTable("users_preferences", {
  userId: bigint("user_id", { mode: "number" })
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  fastLogin: boolean("fast_login").notNull().default(true),
  hideFoundPins: boolean("hide_found_pins").notNull().default(false),
  defaultMapLayer: varchar("default_map_layer", { length: 40 })
    .notNull()
    .default("satellite"),
  updatedAt: bigint("updated_at", { mode: "number" })
    .notNull()
    .default(epochMsNowDefault),
});

export const userOauthAccounts = pgTable(
  "user_oauth_accounts",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: varchar("provider", { length: 32 }).notNull(),
    providerAccountId: varchar("provider_account_id", { length: 191 }).notNull(),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    updatedAt: bigint("updated_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    uniqueIndex("uq_oauth_provider_account").on(
      table.provider,
      table.providerAccountId
    ),
    index("idx_oauth_user_id").on(table.userId),
  ]
);

export const userRoles = pgTable(
  "user_roles",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: bigint("role_id", { mode: "number" })
      .notNull()
      .references(() => roles.id, { onDelete: "restrict" }),
    status: varchar("status", { length: 20 }).notNull().default("active"),
    grantedByUserId: bigint("granted_by_user_id", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    expiresAt: bigint("expires_at", { mode: "number" }),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    updatedAt: bigint("updated_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check(
      "chk_user_roles_status",
      sql`${table.status} IN ('active', 'pending', 'paused', 'expired', 'revoked')`
    ),
    uniqueIndex("uq_user_roles_user_role").on(table.userId, table.roleId),
    index("idx_user_roles_user_status").on(table.userId, table.status),
  ]
);

export const roleHistory = pgTable(
  "role_history",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: bigint("role_id", { mode: "number" })
      .notNull()
      .references(() => roles.id, { onDelete: "restrict" }),
    action: varchar("action", { length: 20 }).notNull(),
    actorUserId: bigint("actor_user_id", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    reason: text("reason"),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check(
      "chk_role_history_action",
      sql`${table.action} IN ('granted', 'revoked', 'expired', 'updated')`
    ),
    index("idx_role_history_user_created").on(table.userId, table.createdAt.desc()),
  ]
);

export const regions = pgTable(
  "regions",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    slug: varchar("slug", { length: 120 }).notNull().unique(),
    namePt: varchar("name_pt", { length: 160 }).notNull(),
    nameEn: varchar("name_en", { length: 160 }),
    descriptionPt: text("description_pt"),
    centerX: doublePrecision("center_x").notNull().default(0),
    centerY: doublePrecision("center_y").notNull().default(0),
    defaultZoom: doublePrecision("default_zoom").notNull().default(3),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    updatedAt: bigint("updated_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [index("idx_regions_sort_order").on(table.sortOrder)]
);

export const categories = pgTable(
  "categories",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    slug: varchar("slug", { length: 120 }).notNull().unique(),
    groupKey: varchar("group_key", { length: 64 }).notNull(),
    groupLabelPt: varchar("group_label_pt", { length: 120 }).notNull(),
    namePt: varchar("name_pt", { length: 140 }).notNull(),
    nameEn: varchar("name_en", { length: 140 }),
    iconKey: varchar("icon_key", { length: 80 }).notNull(),
    colorHex: varchar("color_hex", { length: 16 }).notNull().default("#ff4d8d"),
    defaultVisible: boolean("default_visible").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    updatedAt: bigint("updated_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [index("idx_categories_group_sort").on(table.groupKey, table.sortOrder)]
);

export const pins = pgTable(
  "pins",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    slug: varchar("slug", { length: 180 }).notNull().unique(),
    titlePt: varchar("title_pt", { length: 200 }).notNull(),
    titleEn: varchar("title_en", { length: 200 }),
    descriptionPt: text("description_pt"),
    howToReachPt: text("how_to_reach_pt"),
    floridaRefPt: text("florida_ref_pt"),
    categoryId: bigint("category_id", { mode: "number" })
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    regionId: bigint("region_id", { mode: "number" }).references(() => regions.id, {
      onDelete: "set null",
    }),
    x: doublePrecision("x").notNull(),
    y: doublePrecision("y").notNull(),
    elevationHint: varchar("elevation_hint", { length: 40 }).notNull().default("ground"),
    status: varchar("status", { length: 24 }).notNull().default("published"),
    verified: boolean("verified").notNull().default(false),
    screenshotUrl: text("screenshot_url"),
    gamePhotoUrl: text("game_photo_url"),
    realPhotoUrl: text("real_photo_url"),
    gamePhotoAuthorId: bigint("game_photo_author_id", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    realPhotoAuthorId: bigint("real_photo_author_id", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    createdByUserId: bigint("created_by_user_id", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    updatedByUserId: bigint("updated_by_user_id", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    updatedAt: bigint("updated_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check("chk_pins_status", sql`${table.status} IN ('published', 'pending', 'archived')`),
    index("idx_pins_status_category_region").on(
      table.status,
      table.categoryId,
      table.regionId
    ),
    index("idx_pins_coords").on(table.x, table.y),
    index("idx_pins_title_trgm").using("gin", sql`${table.titlePt} gin_trgm_ops`),
    index("idx_pins_game_photo_author").on(table.gamePhotoAuthorId),
    index("idx_pins_real_photo_author").on(table.realPhotoAuthorId),
  ]
);

export const pinVideos = pgTable(
  "pin_videos",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    pinId: bigint("pin_id", { mode: "number" })
      .notNull()
      .references(() => pins.id, { onDelete: "cascade" }),
    provider: varchar("provider", { length: 32 }).notNull(),
    videoId: varchar("video_id", { length: 120 }).notNull(),
    originalUrl: text("original_url").notNull(),
    startSeconds: integer("start_seconds").notNull().default(0),
    titlePt: varchar("title_pt", { length: 200 }).notNull(),
    creatorName: varchar("creator_name", { length: 120 }).notNull(),
    creatorChannelUrl: text("creator_channel_url"),
    thumbnailUrl: text("thumbnail_url"),
    status: varchar("status", { length: 24 }).notNull().default("approved"),
    votesCount: integer("votes_count").notNull().default(0),
    submittedByUserId: bigint("submitted_by_user_id", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    updatedAt: bigint("updated_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check(
      "chk_pin_videos_status",
      sql`${table.status} IN ('pending', 'approved', 'rejected')`
    ),
    index("idx_pin_videos_pin_status").on(table.pinId, table.status),
    index("idx_pin_videos_pin_approved")
      .on(table.pinId)
      .where(sql`${table.status} = 'approved'`),
    index("idx_pin_videos_submitter_status").on(table.submittedByUserId, table.status),
  ]
);

export const pinSubmissions = pgTable(
  "pin_submissions",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    targetPinId: bigint("target_pin_id", { mode: "number" }).references(() => pins.id, {
      onDelete: "set null",
    }),
    submissionType: varchar("submission_type", { length: 32 }).notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    status: varchar("status", { length: 24 }).notNull().default("pending"),
    moderatorNotes: text("moderator_notes"),
    submittedByUserId: bigint("submitted_by_user_id", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    reviewedByUserId: bigint("reviewed_by_user_id", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    submitterIpHash: varchar("submitter_ip_hash", { length: 64 }),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    reviewedAt: bigint("reviewed_at", { mode: "number" }),
  },
  (table) => [
    check(
      "chk_pin_submissions_status",
      sql`${table.status} IN ('pending', 'approved', 'rejected')`
    ),
    index("idx_pin_submissions_status_created").on(table.status, table.createdAt),
    index("idx_pin_submissions_target_pin_id").on(table.targetPinId),
    index("idx_pin_submissions_user_created").on(
      table.submittedByUserId,
      table.createdAt.desc()
    ),
  ]
);

export const userChecklists = pgTable(
  "user_checklists",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    pinId: bigint("pin_id", { mode: "number" })
      .notNull()
      .references(() => pins.id, { onDelete: "cascade" }),
    foundAt: bigint("found_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    uniqueIndex("uq_user_checklists_user_pin").on(table.userId, table.pinId),
    index("idx_user_checklists_pin_id").on(table.pinId),
  ]
);

export const cheatCodes = pgTable(
  "cheat_codes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    slug: varchar("slug", { length: 140 }).notNull().unique(),
    titlePt: varchar("title_pt", { length: 160 }).notNull(),
    effectPt: text("effect_pt").notNull(),
    category: varchar("category", { length: 48 }).notNull(),
    codePs5: varchar("code_ps5", { length: 120 }),
    codeXbox: varchar("code_xbox", { length: 120 }),
    codePc: varchar("code_pc", { length: 120 }),
    phoneNumber: varchar("phone_number", { length: 40 }),
    verified: boolean("verified").notNull().default(false),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    updatedAt: bigint("updated_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [index("idx_cheat_codes_category").on(table.category)]
);

export const logErrors = pgTable(
  "log_errors",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    incidentId: varchar("incident_id", { length: 36 }).notNull().unique(),
    userId: bigint("user_id", { mode: "number" }).references(() => users.id, {
      onDelete: "set null",
    }),
    message: text("message").notNull(),
    code: varchar("code", { length: 50 }).notNull().default("INTERNAL_ERROR"),
    statusCode: integer("status_code").notNull().default(500),
    errorTrace: text("error_trace"),
    contextData: jsonb("context_data").$type<Record<string, unknown>>(),
    timestamp: bigint("timestamp", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    status: varchar("status", { length: 20 }).notNull().default("OPEN"),
  },
  (table) => [
    check("chk_log_errors_status", sql`${table.status} IN ('OPEN', 'RESOLVED', 'IGNORED')`),
    index("idx_log_errors_status_ts").on(table.status, table.timestamp.desc()),
    index("idx_log_errors_timestamp").on(table.timestamp.desc()),
  ]
);

export const analyticsEvents = pgTable(
  "analytics_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    sessionKey: varchar("session_key", { length: 64 }).notNull(),
    userId: bigint("user_id", { mode: "number" }).references(() => users.id, {
      onDelete: "set null",
    }),
    eventType: varchar("event_type", { length: 64 }).notNull(),
    categorySlug: varchar("category_slug", { length: 120 }),
    regionSlug: varchar("region_slug", { length: 120 }),
    pinSlug: varchar("pin_slug", { length: 180 }),
    routeId: varchar("route_id", { length: 64 }),
    durationMs: integer("duration_ms"),
    x: doublePrecision("x"),
    y: doublePrecision("y"),
    countryCode: varchar("country_code", { length: 8 }),
    city: varchar("city", { length: 100 }),
    geoLat: doublePrecision("geo_lat"),
    geoLon: doublePrecision("geo_lon"),
    deviceType: varchar("device_type", { length: 24 }).notNull().default("desktop"),
    language: varchar("language", { length: 16 }),
    pagePath: varchar("page_path", { length: 255 }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    index("idx_analytics_events_created_at").on(table.createdAt.desc()),
    index("idx_analytics_events_pin_ts").on(table.pinSlug, table.createdAt.desc()),
    index("idx_analytics_events_type_ts").on(table.eventType, table.createdAt.desc()),
    index("idx_analytics_events_session_ts").on(table.sessionKey, table.createdAt.desc()),
    index("idx_analytics_events_category_ts").on(
      table.categorySlug,
      table.createdAt.desc()
    ),
    index("idx_analytics_events_region_ts").on(table.regionSlug, table.createdAt.desc()),
    index("idx_analytics_events_route").on(table.routeId, table.eventType),
  ]
);

export const apiRequestLogs = pgTable(
  "api_request_logs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    method: varchar("method", { length: 12 }).notNull(),
    route: varchar("route", { length: 200 }).notNull(),
    statusCode: integer("status_code").notNull(),
    latencyMs: integer("latency_ms").notNull(),
    userId: bigint("user_id", { mode: "number" }).references(() => users.id, {
      onDelete: "set null",
    }),
    ip: varchar("ip", { length: 45 }),
    countryCode: varchar("country_code", { length: 8 }),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    index("idx_api_request_logs_ts").on(table.createdAt.desc()),
    index("idx_api_request_logs_route_status").on(table.route, table.statusCode),
  ]
);

export const pinTips = pgTable(
  "pin_tips",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    pinId: bigint("pin_id", { mode: "number" })
      .notNull()
      .references(() => pins.id, { onDelete: "cascade" }),
    userId: bigint("user_id", { mode: "number" }).references(() => users.id, {
      onDelete: "set null",
    }),
    content: text("content").notNull(),
    votesCount: integer("votes_count").notNull().default(1),
    status: varchar("status", { length: 20 }).notNull().default("approved"),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check("chk_pin_tips_status", sql`${table.status} IN ('pending', 'approved', 'rejected')`),
    index("idx_pin_tips_pin_votes").on(
      table.pinId,
      table.votesCount.desc(),
      table.createdAt.desc()
    ),
    index("idx_pin_tips_pin_status_votes").on(
      table.pinId,
      table.status,
      table.votesCount.desc(),
      table.createdAt.desc()
    ),
  ]
);

export const userVideoVotes = pgTable(
  "user_video_votes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    videoId: bigint("video_id", { mode: "number" })
      .notNull()
      .references(() => pinVideos.id, { onDelete: "cascade" }),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    unique("uq_user_video_votes_user_video").on(table.userId, table.videoId),
    index("idx_user_video_votes_video_id").on(table.videoId),
  ]
);

export const userTipVotes = pgTable(
  "user_tip_votes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tipId: bigint("tip_id", { mode: "number" })
      .notNull()
      .references(() => pinTips.id, { onDelete: "cascade" }),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    unique("uq_user_tip_votes_user_tip").on(table.userId, table.tipId),
    index("idx_user_tip_votes_tip_id").on(table.tipId),
  ]
);
