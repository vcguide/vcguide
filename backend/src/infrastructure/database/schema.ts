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
    displayNameUpdatedAt: bigint("display_name_updated_at", { mode: "number" }),
    usernameUpdatedAt: bigint("username_updated_at", { mode: "number" }),
    emailUpdatedAt: bigint("email_updated_at", { mode: "number" }),
    emailVerifiedAt: bigint("email_verified_at", { mode: "number" }),
    welcomeEmailSentAt: bigint("welcome_email_sent_at", { mode: "number" }),
    verificationNudgeSentAt: bigint("verification_nudge_sent_at", { mode: "number" }),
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

export const neighborhoods = pgTable(
  "neighborhoods",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    slug: varchar("slug", { length: 140 }).notNull().unique(),
    regionId: bigint("region_id", { mode: "number" }).references(() => regions.id, {
      onDelete: "set null",
    }),
    countyCode: varchar("county_code", { length: 64 }).notNull(),
    countyNamePt: varchar("county_name_pt", { length: 140 }).notNull(),
    namePt: varchar("name_pt", { length: 160 }).notNull(),
    nameEn: varchar("name_en", { length: 160 }),
    isCounty: boolean("is_county").notNull().default(false),
    polygonGeoJson: jsonb("polygon_geojson")
      .$type<Array<Array<[number, number]>>>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    bboxMinX: doublePrecision("bbox_min_x").notNull().default(0),
    bboxMaxX: doublePrecision("bbox_max_x").notNull().default(0),
    bboxMinY: doublePrecision("bbox_min_y").notNull().default(0),
    bboxMaxY: doublePrecision("bbox_max_y").notNull().default(0),
    centerX: doublePrecision("center_x").notNull().default(0),
    centerY: doublePrecision("center_y").notNull().default(0),
    areaScore: bigint("area_score", { mode: "number" }).notNull().default(1000000),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    updatedAt: bigint("updated_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [index("idx_neighborhoods_region").on(table.regionId, table.sortOrder)]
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
    isTrackable: boolean("is_trackable").notNull().default(true),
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
    neighborhoodId: bigint("neighborhood_id", { mode: "number" }).references(
      () => neighborhoods.id,
      { onDelete: "set null" }
    ),
    x: doublePrecision("x").notNull(),
    y: doublePrecision("y").notNull(),
    elevationHint: varchar("elevation_hint", { length: 40 }).notNull().default("ground"),
    status: varchar("status", { length: 24 }).notNull().default("published"),
    verified: boolean("verified").notNull().default(false),
    isTrackable: boolean("is_trackable").notNull().default(true),
    isMissable: boolean("is_missable").notNull().default(false),
    chapterTag: varchar("chapter_tag", { length: 40 }),
    sourceExternalId: varchar("source_external_id", { length: 120 }),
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
    index("idx_pins_neighborhood_id").on(table.neighborhoodId),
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
    userAgentCategory: varchar("user_agent_category", { length: 32 })
      .notNull()
      .default("human"),
    botName: varchar("bot_name", { length: 64 }),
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

export const storeItems = pgTable(
  "store_items",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    slug: varchar("slug", { length: 160 }).notNull().unique(),
    storePinId: bigint("store_pin_id", { mode: "number" })
      .notNull()
      .references(() => pins.id, { onDelete: "cascade" }),
    characterCode: varchar("character_code", { length: 20 }).notNull(),
    slotCode: varchar("slot_code", { length: 30 }).notNull(),
    namePt: varchar("name_pt", { length: 160 }).notNull(),
    nameEn: varchar("name_en", { length: 160 }),
    brandName: varchar("brand_name", { length: 120 }),
    priceUsd: integer("price_usd").notNull().default(0),
    colorNamePt: varchar("color_name_pt", { length: 80 }),
    colorNameEn: varchar("color_name_en", { length: 80 }),
    imageUrl: text("image_url"),
    unlockRequirementPt: text("unlock_requirement_pt"),
    unlockRequirementEn: text("unlock_requirement_en"),
    status: varchar("status", { length: 20 }).notNull().default("approved"),
    verified: boolean("verified").notNull().default(false),
    submittedByUserId: bigint("submitted_by_user_id", {
      mode: "number",
    }).references(() => users.id, { onDelete: "set null" }),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    updatedAt: bigint("updated_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check(
      "chk_store_items_character",
      sql`${table.characterCode} IN ('lucia', 'jason', 'unisex')`
    ),
    check(
      "chk_store_items_slot",
      sql`${table.slotCode} IN ('head', 'eyewear', 'top', 'outerwear', 'bottom', 'footwear', 'accessory', 'hair', 'tattoo')`
    ),
    check("chk_store_items_price", sql`${table.priceUsd} >= 0`),
    check(
      "chk_store_items_status",
      sql`${table.status} IN ('pending', 'approved', 'rejected')`
    ),
    index("idx_store_items_store_pin").on(table.storePinId),
    index("idx_store_items_char_slot").on(table.characterCode, table.slotCode),
    index("idx_store_items_status").on(table.status),
  ]
);

export const outfits = pgTable(
  "outfits",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    slug: varchar("slug", { length: 160 }).notNull().unique(),
    authorUserId: bigint("author_user_id", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    characterCode: varchar("character_code", { length: 20 }).notNull(),
    titlePt: varchar("title_pt", { length: 160 }).notNull(),
    titleEn: varchar("title_en", { length: 160 }),
    descriptionPt: text("description_pt"),
    descriptionEn: text("description_en"),
    styleTag: varchar("style_tag", { length: 40 })
      .notNull()
      .default("streetwear"),
    totalPriceUsd: integer("total_price_usd").notNull().default(0),
    coverImageUrl: text("cover_image_url"),
    imageUrls: jsonb("image_urls").$type<string[]>().notNull().default([]),
    videoUrl: text("video_url"),
    votesCount: integer("votes_count").notNull().default(1),
    savesCount: integer("saves_count").notNull().default(0),
    featured: boolean("featured").notNull().default(false),
    verified: boolean("verified").notNull().default(false),
    status: varchar("status", { length: 20 }).notNull().default("approved"),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    updatedAt: bigint("updated_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check(
      "chk_outfits_character",
      sql`${table.characterCode} IN ('lucia', 'jason', 'unisex')`
    ),
    check("chk_outfits_total_price", sql`${table.totalPriceUsd} >= 0`),
    check(
      "chk_outfits_status",
      sql`${table.status} IN ('pending', 'approved', 'rejected')`
    ),
    index("idx_outfits_char_status").on(table.characterCode, table.status),
    index("idx_outfits_votes").on(table.votesCount.desc(), table.createdAt.desc()),
    index("idx_outfits_author").on(table.authorUserId),
  ]
);

export const outfitItems = pgTable(
  "outfit_items",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    outfitId: bigint("outfit_id", { mode: "number" })
      .notNull()
      .references(() => outfits.id, { onDelete: "cascade" }),
    storeItemId: bigint("store_item_id", { mode: "number" })
      .notNull()
      .references(() => storeItems.id, { onDelete: "cascade" }),
    slotCode: varchar("slot_code", { length: 30 }).notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    notesPt: text("notes_pt"),
    notesEn: text("notes_en"),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check(
      "chk_outfit_items_slot",
      sql`${table.slotCode} IN ('head', 'eyewear', 'top', 'outerwear', 'bottom', 'footwear', 'accessory', 'hair', 'tattoo')`
    ),
    unique("uq_outfit_items_outfit_item").on(table.outfitId, table.storeItemId),
    index("idx_outfit_items_outfit_id").on(table.outfitId),
  ]
);

export const userSavedOutfits = pgTable(
  "user_saved_outfits",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    outfitId: bigint("outfit_id", { mode: "number" })
      .notNull()
      .references(() => outfits.id, { onDelete: "cascade" }),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    unique("uq_user_saved_outfits_user_outfit").on(table.userId, table.outfitId),
    index("idx_user_saved_outfits_outfit_id").on(table.outfitId),
  ]
);

export const userOutfitVotes = pgTable(
  "user_outfit_votes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    outfitId: bigint("outfit_id", { mode: "number" })
      .notNull()
      .references(() => outfits.id, { onDelete: "cascade" }),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    unique("uq_user_outfit_votes_user_outfit").on(table.userId, table.outfitId),
    index("idx_user_outfit_votes_outfit_id").on(table.outfitId),
  ]
);

export const vehicles = pgTable(
  "vehicles",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    slug: varchar("slug", { length: 160 }).notNull().unique(),
    manufacturer: varchar("manufacturer", { length: 100 }).notNull(),
    modelName: varchar("model_name", { length: 160 }).notNull(),
    vehicleClass: varchar("vehicle_class", { length: 30 }).notNull(),
    acquisitionMethod: varchar("acquisition_method", { length: 30 })
      .notNull()
      .default("street_steal"),
    priceUsd: integer("price_usd"),
    topSpeedMph: integer("top_speed_mph"),
    accelerationScore: integer("acceleration_score"),
    handlingScore: integer("handling_score"),
    keyClonerRequired: boolean("key_cloner_required").notNull().default(false),
    wainkCompatible: boolean("waink_compatible").notNull().default(false),
    recommendedModShopPinId: bigint("recommended_mod_shop_pin_id", {
      mode: "number",
    }).references(() => pins.id, { onDelete: "set null" }),
    imageUrl: text("image_url"),
    imageUrls: jsonb("image_urls").$type<string[]>().notNull().default([]),
    videoUrl: text("video_url"),
    descriptionPt: text("description_pt").notNull(),
    descriptionEn: text("description_en"),
    votesCount: integer("votes_count").notNull().default(0),
    authorUserId: bigint("author_user_id", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    verified: boolean("verified").notNull().default(false),
    status: varchar("status", { length: 20 }).notNull().default("approved"),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    updatedAt: bigint("updated_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check(
      "chk_vehicles_class",
      sql`${table.vehicleClass} IN ('super', 'sports', 'muscle', 'suv', 'motorcycle', 'boat', 'aircraft', 'offroad', 'compact')`
    ),
    check(
      "chk_vehicles_acquisition",
      sql`${table.acquisitionMethod} IN ('street_steal', 'dealership', 'secret_spawn', 'mission_reward', 'rental')`
    ),
    check(
      "chk_vehicles_price",
      sql`${table.priceUsd} IS NULL OR ${table.priceUsd} >= 0`
    ),
    check(
      "chk_vehicles_speed",
      sql`${table.topSpeedMph} IS NULL OR ${table.topSpeedMph} >= 0`
    ),
    check(
      "chk_vehicles_accel",
      sql`${table.accelerationScore} IS NULL OR (${table.accelerationScore} >= 1 AND ${table.accelerationScore} <= 100)`
    ),
    check(
      "chk_vehicles_handling",
      sql`${table.handlingScore} IS NULL OR (${table.handlingScore} >= 1 AND ${table.handlingScore} <= 100)`
    ),
    check(
      "chk_vehicles_status",
      sql`${table.status} IN ('pending', 'approved', 'rejected')`
    ),
    index("idx_vehicles_class").on(table.vehicleClass),
    index("idx_vehicles_method").on(table.acquisitionMethod),
    index("idx_vehicles_mod_shop").on(table.recommendedModShopPinId),
    index("idx_vehicles_status").on(table.status),
    index("idx_vehicles_author_id").on(table.authorUserId),
  ]
);

export const vehicleLocations = pgTable(
  "vehicle_locations",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    vehicleId: bigint("vehicle_id", { mode: "number" })
      .notNull()
      .references(() => vehicles.id, { onDelete: "cascade" }),
    pinId: bigint("pin_id", { mode: "number" })
      .notNull()
      .references(() => pins.id, { onDelete: "cascade" }),
    spawnType: varchar("spawn_type", { length: 30 })
      .notNull()
      .default("fixed"),
    conditionPt: text("condition_pt"),
    conditionEn: text("condition_en"),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check(
      "chk_vehicle_locations_spawn_type",
      sql`${table.spawnType} IN ('fixed', 'random_traffic', 'dealership', 'mission', 'mod_shop')`
    ),
    unique("uq_vehicle_locations_vehicle_pin").on(table.vehicleId, table.pinId),
    index("idx_vehicle_locations_pin_id").on(table.pinId),
  ]
);

export const userGarageVehicles = pgTable(
  "user_garage_vehicles",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    vehicleId: bigint("vehicle_id", { mode: "number" })
      .notNull()
      .references(() => vehicles.id, { onDelete: "cascade" }),
    nickname: varchar("nickname", { length: 80 }),
    ownedAt: bigint("owned_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    unique("uq_user_garage_user_vehicle").on(table.userId, table.vehicleId),
    index("idx_user_garage_vehicle_id").on(table.vehicleId),
  ]
);

export const userVehicleVotes = pgTable(
  "user_vehicle_votes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    vehicleId: bigint("vehicle_id", { mode: "number" })
      .notNull()
      .references(() => vehicles.id, { onDelete: "cascade" }),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    unique("uq_user_vehicle_votes_user_vehicle").on(table.userId, table.vehicleId),
    index("idx_user_vehicle_votes_vehicle_id").on(table.vehicleId),
  ]
);

export const easterEggGuides = pgTable(
  "easter_egg_guides",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    slug: varchar("slug", { length: 160 }).notNull().unique(),
    pinId: bigint("pin_id", { mode: "number" })
      .notNull()
      .references(() => pins.id, { onDelete: "cascade" }),
    categoryCode: varchar("category_code", { length: 40 }).notNull(),
    difficulty: varchar("difficulty", { length: 20 })
      .notNull()
      .default("medium"),
    titlePt: varchar("title_pt", { length: 180 }).notNull(),
    titleEn: varchar("title_en", { length: 180 }),
    summaryPt: text("summary_pt").notNull(),
    summaryEn: text("summary_en"),
    triggerTimeWindow: varchar("trigger_time_window", { length: 60 }),
    triggerWeather: varchar("trigger_weather", { length: 60 }),
    chapterRequirementPt: varchar("chapter_requirement_pt", { length: 140 }),
    chapterRequirementEn: varchar("chapter_requirement_en", { length: 140 }),
    rewardDescriptionPt: text("reward_description_pt"),
    rewardDescriptionEn: text("reward_description_en"),
    coverImageUrl: text("cover_image_url"),
    imageUrls: jsonb("image_urls").$type<string[]>().notNull().default([]),
    videoUrl: text("video_url"),
    votesCount: integer("votes_count").notNull().default(0),
    authorUserId: bigint("author_user_id", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    spoilerWarning: boolean("spoiler_warning").notNull().default(false),
    verified: boolean("verified").notNull().default(false),
    status: varchar("status", { length: 20 }).notNull().default("approved"),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    updatedAt: bigint("updated_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check(
      "chk_easter_egg_guides_cat",
      sql`${table.categoryCode} IN ('myth', 'reference', 'ufo', 'secret_event', 'underwater')`
    ),
    check(
      "chk_easter_egg_guides_diff",
      sql`${table.difficulty} IN ('easy', 'medium', 'hard', 'secret')`
    ),
    check(
      "chk_easter_egg_guides_status",
      sql`${table.status} IN ('pending', 'approved', 'rejected')`
    ),
    index("idx_easter_egg_guides_pin_id").on(table.pinId),
    index("idx_easter_egg_guides_cat_diff").on(
      table.categoryCode,
      table.difficulty
    ),
    index("idx_easter_egg_guides_author_id").on(table.authorUserId),
  ]
);

export const easterEggSteps = pgTable(
  "easter_egg_steps",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    guideId: bigint("guide_id", { mode: "number" })
      .notNull()
      .references(() => easterEggGuides.id, { onDelete: "cascade" }),
    stepOrder: integer("step_order").notNull(),
    titlePt: varchar("title_pt", { length: 160 }).notNull(),
    titleEn: varchar("title_en", { length: 160 }),
    instructionPt: text("instruction_pt").notNull(),
    instructionEn: text("instruction_en"),
    actionVerb: varchar("action_verb", { length: 40 })
      .notNull()
      .default("visit"),
    requiredItemPt: varchar("required_item_pt", { length: 120 }),
    requiredItemEn: varchar("required_item_en", { length: 120 }),
    pinId: bigint("pin_id", { mode: "number" }).references(() => pins.id, {
      onDelete: "set null",
    }),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check("chk_easter_egg_steps_order", sql`${table.stepOrder} > 0`),
    unique("uq_easter_egg_steps_guide_order").on(table.guideId, table.stepOrder),
    index("idx_easter_egg_steps_pin_id").on(table.pinId),
  ]
);

export const userEasterEggProgress = pgTable(
  "user_easter_egg_progress",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    guideId: bigint("guide_id", { mode: "number" })
      .notNull()
      .references(() => easterEggGuides.id, { onDelete: "cascade" }),
    stepId: bigint("step_id", { mode: "number" })
      .notNull()
      .references(() => easterEggSteps.id, { onDelete: "cascade" }),
    completedAt: bigint("completed_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    unique("uq_user_ee_progress_user_step").on(table.userId, table.stepId),
    index("idx_user_ee_progress_user_guide").on(table.userId, table.guideId),
  ]
);

export const userEasterEggVotes = pgTable(
  "user_easter_egg_votes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    guideId: bigint("guide_id", { mode: "number" })
      .notNull()
      .references(() => easterEggGuides.id, { onDelete: "cascade" }),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    unique("uq_user_ee_votes_user_guide").on(table.userId, table.guideId),
    index("idx_user_ee_votes_guide_id").on(table.guideId),
  ]
);

export const userPersonalNotes = pgTable(
  "user_personal_notes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    targetType: varchar("target_type", { length: 30 }).notNull(),
    targetSlug: varchar("target_slug", { length: 180 }).notNull(),
    targetTitle: varchar("target_title", { length: 200 }),
    content: text("content").notNull(),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    updatedAt: bigint("updated_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check(
      "chk_user_personal_notes_target_type",
      sql`${table.targetType} IN ('pin', 'outfit', 'vehicle', 'easter_egg', 'cheat')`
    ),
    unique("uq_user_personal_notes_target").on(
      table.userId,
      table.targetType,
      table.targetSlug
    ),
    index("idx_user_personal_notes_user_updated").on(
      table.userId,
      table.updatedAt.desc()
    ),
  ]
);

export const userSaveSlots = pgTable(
  "user_save_slots",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 60 }).notNull().default("Main Save"),
    isDefault: boolean("is_default").notNull().default(false),
    shareSlug: varchar("share_slug", { length: 48 }).notNull().unique(),
    isPublic: boolean("is_public").notNull().default(true),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
    updatedAt: bigint("updated_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    index("idx_user_save_slots_user_id").on(
      table.userId,
      table.isDefault.desc(),
      table.createdAt
    ),
  ]
);

export const userProgressEntries = pgTable(
  "user_progress_entries",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    saveSlotId: bigint("save_slot_id", { mode: "number" })
      .notNull()
      .references(() => userSaveSlots.id, { onDelete: "cascade" }),
    domainType: varchar("domain_type", { length: 32 }).notNull(),
    itemSlug: varchar("item_slug", { length: 160 }).notNull(),
    completedCount: integer("completed_count").notNull().default(0),
    completed: boolean("completed").notNull().default(false),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    updatedAt: bigint("updated_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check(
      "chk_user_progress_domain_type",
      sql`${table.domainType} IN ('track', 'collectible_set', 'vehicle_collection', 'wildlife', 'trophy', 'challenge', 'story_mission', 'ending')`
    ),
    check("chk_user_progress_completed_count", sql`${table.completedCount} >= 0`),
    unique("uq_user_progress_slot_domain_slug").on(
      table.saveSlotId,
      table.domainType,
      table.itemSlug
    ),
    index("idx_user_progress_entries_user_slot").on(
      table.userId,
      table.saveSlotId,
      table.domainType
    ),
  ]
);

export const authVerificationCodes = pgTable(
  "auth_verification_codes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    purpose: varchar("purpose", { length: 32 }).notNull(),
    codeHash: varchar("code_hash", { length: 64 }).notNull(),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(5),
    expiresAt: bigint("expires_at", { mode: "number" }).notNull(),
    consumedAt: bigint("consumed_at", { mode: "number" }),
    createdIp: varchar("created_ip", { length: 45 }),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check(
      "chk_auth_verification_purpose",
      sql`${table.purpose} IN ('email_verification', 'password_reset', 'account_recovery')`
    ),
    check("chk_auth_verification_attempts", sql`${table.attempts} >= 0`),
    check("chk_auth_verification_max_attempts", sql`${table.maxAttempts} > 0`),
    index("idx_auth_verification_user_purpose").on(
      table.userId,
      table.purpose,
      table.createdAt.desc()
    ),
    index("idx_auth_verification_expires_at").on(table.expiresAt),
  ]
);

export const mailDeliveryLogs = pgTable(
  "mail_delivery_logs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    direction: varchar("direction", { length: 16 }).notNull().default("outbound"),
    category: varchar("category", { length: 48 }).notNull(),
    provider: varchar("provider", { length: 24 }).notNull(),
    status: varchar("status", { length: 16 }).notNull(),
    userId: bigint("user_id", { mode: "number" }).references(() => users.id, {
      onDelete: "set null",
    }),
    fromMailbox: varchar("from_mailbox", { length: 160 }),
    recipientDomain: varchar("recipient_domain", { length: 160 }),
    recipientHash: varchar("recipient_hash", { length: 64 }),
    department: varchar("department", { length: 32 }),
    language: varchar("language", { length: 16 }),
    messageId: varchar("message_id", { length: 255 }),
    latencyMs: integer("latency_ms").notNull().default(0),
    errorMessage: varchar("error_message", { length: 500 }),
    createdAt: bigint("created_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check(
      "chk_mail_delivery_logs_direction",
      sql`${table.direction} IN ('outbound', 'inbound')`
    ),
    check(
      "chk_mail_delivery_logs_category",
      sql`${table.category} IN ('email_verification', 'welcome', 'password_reset', 'account_recovery', 'verification_invite', 'contact_form', 'automated_campaign', 'system_other')`
    ),
    check(
      "chk_mail_delivery_logs_provider",
      sql`${table.provider} IN ('smtp', 'resend', 'noop')`
    ),
    check(
      "chk_mail_delivery_logs_status",
      sql`${table.status} IN ('delivered', 'failed', 'skipped')`
    ),
    check("chk_mail_delivery_logs_latency", sql`${table.latencyMs} >= 0`),
    index("idx_mail_delivery_logs_created_at").on(table.createdAt.desc()),
    index("idx_mail_delivery_logs_cat_status").on(
      table.category,
      table.status,
      table.createdAt.desc()
    ),
    index("idx_mail_delivery_logs_user_id").on(
      table.userId,
      table.createdAt.desc()
    ),
  ]
);

export const mailMailboxSnapshots = pgTable(
  "mail_mailbox_snapshots",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    stalwartAccountId: varchar("stalwart_account_id", { length: 64 }).notNull(),
    accountEmail: varchar("account_email", { length: 160 }).notNull().unique(),
    inboxTotal: integer("inbox_total").notNull().default(0),
    inboxUnread: integer("inbox_unread").notNull().default(0),
    sentTotal: integer("sent_total").notNull().default(0),
    junkTotal: integer("junk_total").notNull().default(0),
    trashTotal: integer("trash_total").notNull().default(0),
    draftsTotal: integer("drafts_total").notNull().default(0),
    totalEmails: integer("total_emails").notNull().default(0),
    lastSyncOk: boolean("last_sync_ok").notNull().default(true),
    lastError: varchar("last_error", { length: 500 }),
    syncedAt: bigint("synced_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check("chk_mail_mailbox_inbox_total", sql`${table.inboxTotal} >= 0`),
    check("chk_mail_mailbox_inbox_unread", sql`${table.inboxUnread} >= 0`),
    check("chk_mail_mailbox_sent_total", sql`${table.sentTotal} >= 0`),
    check("chk_mail_mailbox_junk_total", sql`${table.junkTotal} >= 0`),
    check("chk_mail_mailbox_trash_total", sql`${table.trashTotal} >= 0`),
    check("chk_mail_mailbox_drafts_total", sql`${table.draftsTotal} >= 0`),
    check("chk_mail_mailbox_total_emails", sql`${table.totalEmails} >= 0`),
    index("idx_mail_mailbox_snapshots_synced_at").on(table.syncedAt.desc()),
  ]
);

export const mailServerMessages = pgTable(
  "mail_server_messages",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    stalwartAccountId: varchar("stalwart_account_id", { length: 64 }).notNull(),
    stalwartEmailId: varchar("stalwart_email_id", { length: 128 }).notNull(),
    accountEmail: varchar("account_email", { length: 160 }).notNull(),
    direction: varchar("direction", { length: 16 }).notNull(),
    folderRole: varchar("folder_role", { length: 32 }).notNull().default("inbox"),
    fromDomain: varchar("from_domain", { length: 160 }),
    toDomain: varchar("to_domain", { length: 160 }),
    isUnread: boolean("is_unread").notNull().default(false),
    isJunk: boolean("is_junk").notNull().default(false),
    sizeBytes: integer("size_bytes").notNull().default(0),
    receivedAt: bigint("received_at", { mode: "number" }).notNull(),
    syncedAt: bigint("synced_at", { mode: "number" })
      .notNull()
      .default(epochMsNowDefault),
  },
  (table) => [
    check(
      "chk_mail_server_messages_direction",
      sql`${table.direction} IN ('inbound', 'outbound')`
    ),
    check(
      "chk_mail_server_messages_folder_role",
      sql`${table.folderRole} IN ('inbox', 'sent', 'junk', 'trash', 'drafts', 'other')`
    ),
    check("chk_mail_server_messages_size_bytes", sql`${table.sizeBytes} >= 0`),
    unique("uq_mail_server_messages_acc_email").on(
      table.stalwartAccountId,
      table.stalwartEmailId
    ),
    index("idx_mail_server_messages_dir_received").on(
      table.direction,
      table.receivedAt.desc()
    ),
    index("idx_mail_server_messages_account_dir").on(
      table.accountEmail,
      table.direction,
      table.receivedAt.desc()
    ),
  ]
);

export const automatedEmailTemplates = pgTable(
  "automated_email_templates",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    slug: varchar("slug", { length: 80 }).notNull().unique(),
    name: varchar("name", { length: 140 }).notNull(),
    description: varchar("description", { length: 400 }).notNull().default(""),
    subject: varchar("subject", { length: 200 }).notNull(),
    htmlBody: text("html_body").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    scheduleCron: varchar("schedule_cron", { length: 64 }),
    lastTestSentAt: bigint("last_test_sent_at", { mode: "number" }),
    lastBroadcastAt: bigint("last_broadcast_at", { mode: "number" }),
    lastBroadcastCount: integer("last_broadcast_count").notNull().default(0),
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
    check(
      "chk_automated_email_broadcast_count",
      sql`${table.lastBroadcastCount} >= 0`
    ),
    index("idx_automated_email_templates_slug").on(table.slug),
  ]
);
