import {
  bigint,
  bigserial,
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

/**
 * Better Auth native tables (`text` IDs + `timestamp`).
 * Keeping Better Auth's canonical column types prevents adapter/CLI/admin-plugin friction.
 */
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role").notNull().default("user"),
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    impersonatedBy: text("impersonated_by"),
  },
  (table) => [index("idx_session_user_id").on(table.userId)]
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [index("idx_account_user_id").on(table.userId)]
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => [index("idx_verification_identifier").on(table.identifier)]
);

/**
 * GTA6Maps domain tables (`BIGSERIAL` numeric IDs + `BIGINT` Unix epoch ms timestamps).
 * Numeric `pins.id` maps directly to MapLibre GL JS feature `id` for 60fps `setFeatureState()`.
 */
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
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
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
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [
    index("idx_categories_group_sort").on(table.groupKey, table.sortOrder),
  ]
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
    regionId: bigint("region_id", { mode: "number" }).references(
      () => regions.id,
      { onDelete: "set null" }
    ),
    x: doublePrecision("x").notNull(),
    y: doublePrecision("y").notNull(),
    elevationHint: varchar("elevation_hint", { length: 40 })
      .notNull()
      .default("ground"),
    status: varchar("status", { length: 24 }).notNull().default("published"),
    verified: boolean("verified").notNull().default(false),
    screenshotUrl: text("screenshot_url"),
    createdByUserId: text("created_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    updatedByUserId: text("updated_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [
    index("idx_pins_status_category_region").on(
      table.status,
      table.categoryId,
      table.regionId
    ),
    index("idx_pins_coords").on(table.x, table.y),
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
    submittedByUserId: text("submitted_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [
    index("idx_pin_videos_pin_status").on(table.pinId, table.status),
  ]
);

export const pinSubmissions = pgTable(
  "pin_submissions",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    targetPinId: bigint("target_pin_id", { mode: "number" }).references(
      () => pins.id,
      { onDelete: "set null" }
    ),
    submissionType: varchar("submission_type", { length: 32 }).notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    status: varchar("status", { length: 24 }).notNull().default("pending"),
    moderatorNotes: text("moderator_notes"),
    submittedByUserId: text("submitted_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    reviewedByUserId: text("reviewed_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    submitterIpHash: varchar("submitter_ip_hash", { length: 64 }),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    reviewedAt: bigint("reviewed_at", { mode: "number" }),
  },
  (table) => [
    index("idx_pin_submissions_status_created").on(
      table.status,
      table.createdAt
    ),
  ]
);

export const userChecklists = pgTable(
  "user_checklists",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    pinId: bigint("pin_id", { mode: "number" })
      .notNull()
      .references(() => pins.id, { onDelete: "cascade" }),
    foundAt: bigint("found_at", { mode: "number" }).notNull(),
  },
  (table) => [
    uniqueIndex("uq_user_checklists_user_pin").on(table.userId, table.pinId),
    index("idx_user_checklists_user_id").on(table.userId),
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
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [index("idx_cheat_codes_category").on(table.category)]
);

export const logErrors = pgTable(
  "log_errors",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    incidentId: varchar("incident_id", { length: 36 }).notNull().unique(),
    userId: text("user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    message: text("message").notNull(),
    code: varchar("code", { length: 50 }).notNull().default("INTERNAL_ERROR"),
    statusCode: integer("status_code").notNull().default(500),
    errorTrace: text("error_trace"),
    contextData: jsonb("context_data").$type<Record<string, unknown>>(),
    timestamp: bigint("timestamp", { mode: "number" }).notNull(),
    status: varchar("status", { length: 20 }).notNull().default("OPEN"),
  },
  (table) => [index("idx_log_errors_status_ts").on(table.status, table.timestamp)]
);
