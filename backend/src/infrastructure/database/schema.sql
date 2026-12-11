-- =============================================================================
-- GTA6MAPS BRASIL - IDEMPOTENT POSTGRESQL SCHEMA (BIGSERIAL + BIGINT EPOCH MS)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. ROLES (Cargos Extensíveis)
CREATE TABLE IF NOT EXISTS roles (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    name_pt VARCHAR(100) NOT NULL,
    name_en VARCHAR(100),
    prefix VARCHAR(40) NOT NULL DEFAULT '',
    color_hex VARCHAR(16) NOT NULL DEFAULT '#94a3b8',
    weight INTEGER NOT NULL DEFAULT 10,
    permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_system BOOLEAN NOT NULL DEFAULT false,
    is_default BOOLEAN NOT NULL DEFAULT false,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_roles_weight ON roles(weight);

-- 2. USERS (Contas com ID numérico 1, 2, 3... + @ único + histórico/telemetria)
CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    username VARCHAR(30) NOT NULL,
    display_name VARCHAR(100),
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role_id BIGINT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    plan VARCHAR(32) NOT NULL DEFAULT 'free'
        CHECK (plan IN ('free', 'vip', 'administration')),
    status VARCHAR(24) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'pending_verification', 'suspended', 'banned', 'deleted')),
    first_login BIGINT,
    last_login BIGINT,
    first_ip VARCHAR(45) NOT NULL,
    last_ip VARCHAR(45) NOT NULL,
    registered_ip VARCHAR(45) NOT NULL,
    ip_history JSONB NOT NULL DEFAULT '[]'::jsonb,
    first_proxy VARCHAR(120),
    last_proxy VARCHAR(120),
    first_version VARCHAR(32) NOT NULL,
    last_version VARCHAR(32) NOT NULL,
    first_platform VARCHAR(32) NOT NULL,
    last_platform VARCHAR(32) NOT NULL,
    last_session_id BIGINT,
    preferred_language VARCHAR(10) NOT NULL DEFAULT 'pt-BR',
    avatar_url TEXT,
    display_name_updated_at BIGINT,
    username_updated_at BIGINT,
    email_updated_at BIGINT,
    email_verified_at BIGINT,
    welcome_email_sent_at BIGINT,
    verification_nudge_sent_at BIGINT,
    registered_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name_updated_at BIGINT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS username_updated_at BIGINT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_updated_at BIGINT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at BIGINT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS welcome_email_sent_at BIGINT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_nudge_sent_at BIGINT;
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_username_lower ON users (LOWER(username));
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower ON users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_role_id ON users(role_id);
CREATE INDEX IF NOT EXISTS idx_users_status_plan ON users(status, plan);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at DESC);

-- 3. USERS_SESSIONS
CREATE TABLE IF NOT EXISTS users_sessions (
    id BIGSERIAL PRIMARY KEY,
    session_uuid VARCHAR(36) NOT NULL UNIQUE DEFAULT gen_random_uuid()::text,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    proxy_id VARCHAR(120),
    login_time BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    logout_time BIGINT,
    duration BIGINT,
    status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'expired', 'revoked')),
    ip VARCHAR(45) NOT NULL,
    version VARCHAR(32) NOT NULL,
    platform VARCHAR(32) NOT NULL,
    user_agent VARCHAR(255),
    expires_at BIGINT NOT NULL,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_users_sessions_user_status ON users_sessions(user_id, status);
CREATE INDEX IF NOT EXISTS idx_users_sessions_user_login ON users_sessions(user_id, login_time DESC);
CREATE INDEX IF NOT EXISTS idx_users_sessions_expires_at ON users_sessions(expires_at);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_users_last_session'
    ) THEN
        ALTER TABLE users
        ADD CONSTRAINT fk_users_last_session
        FOREIGN KEY (last_session_id) REFERENCES users_sessions(id) ON DELETE SET NULL;
    END IF;
END $$;

-- 4. USERS_PREFERENCES (Relação 1:1)
CREATE TABLE IF NOT EXISTS users_preferences (
    user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    fast_login BOOLEAN NOT NULL DEFAULT true,
    hide_found_pins BOOLEAN NOT NULL DEFAULT false,
    default_map_layer VARCHAR(40) NOT NULL DEFAULT 'satellite',
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);

-- 5. USER_OAUTH_ACCOUNTS (Integração futura Google/Discord mantendo users.id numérico)
CREATE TABLE IF NOT EXISTS user_oauth_accounts (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider VARCHAR(32) NOT NULL,
    provider_account_id VARCHAR(191) NOT NULL,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_oauth_provider_account ON user_oauth_accounts(provider, provider_account_id);
CREATE INDEX IF NOT EXISTS idx_oauth_user_id ON user_oauth_accounts(user_id);

-- 6. USER_ROLES & ROLE_HISTORY
CREATE TABLE IF NOT EXISTS user_roles (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id BIGINT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'pending', 'paused', 'expired', 'revoked')),
    granted_by_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    expires_at BIGINT,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_user_roles_user_role ON user_roles(user_id, role_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_user_status ON user_roles(user_id, status);

CREATE TABLE IF NOT EXISTS role_history (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id BIGINT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    action VARCHAR(20) NOT NULL
        CHECK (action IN ('granted', 'revoked', 'expired', 'updated')),
    actor_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    reason TEXT,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_role_history_user_created ON role_history(user_id, created_at DESC);

-- 7. MAPA: REGIONS, CATEGORIES, PINS, PIN_VIDEOS, SUBMISSIONS, CHECKLISTS, CHEATS
CREATE TABLE IF NOT EXISTS regions (
    id BIGSERIAL PRIMARY KEY,
    slug VARCHAR(120) NOT NULL UNIQUE,
    name_pt VARCHAR(160) NOT NULL,
    name_en VARCHAR(160),
    description_pt TEXT,
    center_x DOUBLE PRECISION NOT NULL DEFAULT 0,
    center_y DOUBLE PRECISION NOT NULL DEFAULT 0,
    default_zoom DOUBLE PRECISION NOT NULL DEFAULT 3,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_regions_sort_order ON regions(sort_order);

CREATE TABLE IF NOT EXISTS neighborhoods (
    id BIGSERIAL PRIMARY KEY,
    slug VARCHAR(140) NOT NULL UNIQUE,
    region_id BIGINT REFERENCES regions(id) ON DELETE SET NULL,
    county_code VARCHAR(64) NOT NULL,
    county_name_pt VARCHAR(140) NOT NULL,
    name_pt VARCHAR(160) NOT NULL,
    name_en VARCHAR(160),
    is_county BOOLEAN NOT NULL DEFAULT false,
    polygon_geojson JSONB NOT NULL DEFAULT '[]'::jsonb,
    bbox_min_x DOUBLE PRECISION NOT NULL DEFAULT 0,
    bbox_max_x DOUBLE PRECISION NOT NULL DEFAULT 0,
    bbox_min_y DOUBLE PRECISION NOT NULL DEFAULT 0,
    bbox_max_y DOUBLE PRECISION NOT NULL DEFAULT 0,
    center_x DOUBLE PRECISION NOT NULL DEFAULT 0,
    center_y DOUBLE PRECISION NOT NULL DEFAULT 0,
    area_score BIGINT NOT NULL DEFAULT 1000000,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_neighborhoods_region ON neighborhoods(region_id, sort_order);

CREATE TABLE IF NOT EXISTS categories (
    id BIGSERIAL PRIMARY KEY,
    slug VARCHAR(120) NOT NULL UNIQUE,
    group_key VARCHAR(64) NOT NULL,
    group_label_pt VARCHAR(120) NOT NULL,
    name_pt VARCHAR(140) NOT NULL,
    name_en VARCHAR(140),
    icon_key VARCHAR(80) NOT NULL,
    color_hex VARCHAR(16) NOT NULL DEFAULT '#ff4d8d',
    default_visible BOOLEAN NOT NULL DEFAULT true,
    is_trackable BOOLEAN NOT NULL DEFAULT true,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
ALTER TABLE categories ADD COLUMN IF NOT EXISTS is_trackable BOOLEAN NOT NULL DEFAULT true;
CREATE INDEX IF NOT EXISTS idx_categories_group_sort ON categories(group_key, sort_order);

CREATE TABLE IF NOT EXISTS pins (
    id BIGSERIAL PRIMARY KEY,
    slug VARCHAR(180) NOT NULL UNIQUE,
    title_pt VARCHAR(200) NOT NULL,
    title_en VARCHAR(200),
    description_pt TEXT,
    how_to_reach_pt TEXT,
    florida_ref_pt TEXT,
    category_id BIGINT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    region_id BIGINT REFERENCES regions(id) ON DELETE SET NULL,
    neighborhood_id BIGINT REFERENCES neighborhoods(id) ON DELETE SET NULL,
    x DOUBLE PRECISION NOT NULL,
    y DOUBLE PRECISION NOT NULL,
    elevation_hint VARCHAR(40) NOT NULL DEFAULT 'ground',
    status VARCHAR(24) NOT NULL DEFAULT 'published'
        CHECK (status IN ('published', 'pending', 'archived')),
    verified BOOLEAN NOT NULL DEFAULT false,
    is_trackable BOOLEAN NOT NULL DEFAULT true,
    is_missable BOOLEAN NOT NULL DEFAULT false,
    chapter_tag VARCHAR(40),
    source_external_id VARCHAR(120),
    screenshot_url TEXT,
    game_photo_url TEXT,
    real_photo_url TEXT,
    game_photo_author_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    real_photo_author_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_by_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    updated_by_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
ALTER TABLE pins ADD COLUMN IF NOT EXISTS game_photo_url TEXT;
ALTER TABLE pins ADD COLUMN IF NOT EXISTS real_photo_url TEXT;
ALTER TABLE pins ADD COLUMN IF NOT EXISTS game_photo_author_id BIGINT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE pins ADD COLUMN IF NOT EXISTS real_photo_author_id BIGINT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE pins ADD COLUMN IF NOT EXISTS neighborhood_id BIGINT REFERENCES neighborhoods(id) ON DELETE SET NULL;
ALTER TABLE pins ADD COLUMN IF NOT EXISTS is_trackable BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE pins ADD COLUMN IF NOT EXISTS is_missable BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE pins ADD COLUMN IF NOT EXISTS chapter_tag VARCHAR(40);
ALTER TABLE pins ADD COLUMN IF NOT EXISTS source_external_id VARCHAR(120);
CREATE INDEX IF NOT EXISTS idx_pins_status_category_region ON pins(status, category_id, region_id);
CREATE INDEX IF NOT EXISTS idx_pins_neighborhood_id ON pins(neighborhood_id);
CREATE INDEX IF NOT EXISTS idx_pins_coords ON pins(x, y);
CREATE INDEX IF NOT EXISTS idx_pins_title_trgm ON pins USING gin (title_pt gin_trgm_ops);

CREATE TABLE IF NOT EXISTS pin_videos (
    id BIGSERIAL PRIMARY KEY,
    pin_id BIGINT NOT NULL REFERENCES pins(id) ON DELETE CASCADE,
    provider VARCHAR(32) NOT NULL,
    video_id VARCHAR(120) NOT NULL,
    original_url TEXT NOT NULL,
    start_seconds INTEGER NOT NULL DEFAULT 0,
    title_pt VARCHAR(200) NOT NULL,
    creator_name VARCHAR(120) NOT NULL,
    creator_channel_url TEXT,
    thumbnail_url TEXT,
    status VARCHAR(24) NOT NULL DEFAULT 'approved'
        CHECK (status IN ('pending', 'approved', 'rejected')),
    votes_count INTEGER NOT NULL DEFAULT 0,
    submitted_by_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_pin_videos_pin_status ON pin_videos(pin_id, status);
CREATE INDEX IF NOT EXISTS idx_pin_videos_pin_approved ON pin_videos(pin_id) WHERE status = 'approved';

CREATE TABLE IF NOT EXISTS pin_submissions (
    id BIGSERIAL PRIMARY KEY,
    target_pin_id BIGINT REFERENCES pins(id) ON DELETE SET NULL,
    submission_type VARCHAR(32) NOT NULL,
    payload JSONB NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected')),
    moderator_notes TEXT,
    submitted_by_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    reviewed_by_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    submitter_ip_hash VARCHAR(64),
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    reviewed_at BIGINT
);
CREATE INDEX IF NOT EXISTS idx_pin_submissions_status_created ON pin_submissions(status, created_at);
CREATE INDEX IF NOT EXISTS idx_pin_submissions_target_pin_id ON pin_submissions(target_pin_id);

CREATE TABLE IF NOT EXISTS user_checklists (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    pin_id BIGINT NOT NULL REFERENCES pins(id) ON DELETE CASCADE,
    found_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_user_checklists_user_pin ON user_checklists(user_id, pin_id);
DROP INDEX IF EXISTS idx_user_checklists_user_id;
CREATE INDEX IF NOT EXISTS idx_user_checklists_pin_id ON user_checklists(pin_id);

CREATE TABLE IF NOT EXISTS cheat_codes (
    id BIGSERIAL PRIMARY KEY,
    slug VARCHAR(140) NOT NULL UNIQUE,
    title_pt VARCHAR(160) NOT NULL,
    effect_pt TEXT NOT NULL,
    category VARCHAR(48) NOT NULL,
    code_ps5 VARCHAR(120),
    code_xbox VARCHAR(120),
    code_pc VARCHAR(120),
    phone_number VARCHAR(40),
    verified BOOLEAN NOT NULL DEFAULT false,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_cheat_codes_category ON cheat_codes(category);

-- 8. LOG_ERRORS (Auditoria Centralizada de Incidentes)
CREATE TABLE IF NOT EXISTS log_errors (
    id BIGSERIAL PRIMARY KEY,
    incident_id VARCHAR(36) NOT NULL UNIQUE,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    message TEXT NOT NULL,
    code VARCHAR(50) NOT NULL DEFAULT 'INTERNAL_ERROR',
    status_code INTEGER NOT NULL DEFAULT 500,
    error_trace TEXT,
    context_data JSONB,
    timestamp BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN'
        CHECK (status IN ('OPEN', 'RESOLVED', 'IGNORED'))
);
CREATE INDEX IF NOT EXISTS idx_log_errors_status_ts ON log_errors(status, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_log_errors_timestamp ON log_errors(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_users_sessions_status_expires ON users_sessions(status, expires_at);
CREATE INDEX IF NOT EXISTS idx_pin_submissions_user_created ON pin_submissions(submitted_by_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pins_game_photo_author ON pins(game_photo_author_id);
CREATE INDEX IF NOT EXISTS idx_pins_real_photo_author ON pins(real_photo_author_id);
CREATE INDEX IF NOT EXISTS idx_pin_videos_submitter_status ON pin_videos(submitted_by_user_id, status);

-- 9. ANALYTICS_EVENTS (Telemetria Completa de Uso, Rotas, Buscas, Geo e Erros de UI)
CREATE TABLE IF NOT EXISTS analytics_events (
    id BIGSERIAL PRIMARY KEY,
    session_key VARCHAR(64) NOT NULL,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    event_type VARCHAR(64) NOT NULL,
    category_slug VARCHAR(120),
    region_slug VARCHAR(120),
    pin_slug VARCHAR(180),
    route_id VARCHAR(64),
    duration_ms INTEGER,
    x DOUBLE PRECISION,
    y DOUBLE PRECISION,
    country_code VARCHAR(8),
    city VARCHAR(100),
    geo_lat DOUBLE PRECISION,
    geo_lon DOUBLE PRECISION,
    device_type VARCHAR(24) NOT NULL DEFAULT 'desktop',
    language VARCHAR(16),
    page_path VARCHAR(255),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS geo_lat DOUBLE PRECISION;
ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS geo_lon DOUBLE PRECISION;
CREATE INDEX IF NOT EXISTS idx_analytics_events_created_at ON analytics_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_pin_ts ON analytics_events(pin_slug, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_type_ts ON analytics_events(event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_session_ts ON analytics_events(session_key, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_category_ts ON analytics_events(category_slug, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_region_ts ON analytics_events(region_slug, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_route ON analytics_events(route_id, event_type);

-- 10. API_REQUEST_LOGS (Observabilidade de Latencia, Status HTTP e Gargalos REST)
CREATE TABLE IF NOT EXISTS api_request_logs (
    id BIGSERIAL PRIMARY KEY,
    method VARCHAR(12) NOT NULL,
    route VARCHAR(200) NOT NULL,
    status_code INTEGER NOT NULL,
    latency_ms INTEGER NOT NULL,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    ip VARCHAR(45),
    country_code VARCHAR(8),
    user_agent_category VARCHAR(32) NOT NULL DEFAULT 'human',
    bot_name VARCHAR(64),
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
ALTER TABLE api_request_logs ADD COLUMN IF NOT EXISTS user_agent_category VARCHAR(32) NOT NULL DEFAULT 'human';
ALTER TABLE api_request_logs ADD COLUMN IF NOT EXISTS bot_name VARCHAR(64);
CREATE INDEX IF NOT EXISTS idx_api_request_logs_ts ON api_request_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_api_request_logs_route_status ON api_request_logs(route, status_code);
CREATE INDEX IF NOT EXISTS idx_api_request_logs_ua_ts ON api_request_logs(user_agent_category, created_at DESC);

-- 11. PIN_TIPS (Dicas Curtas da Comunidade nos Pinos com Upvotes)
CREATE TABLE IF NOT EXISTS pin_tips (
    id BIGSERIAL PRIMARY KEY,
    pin_id BIGINT NOT NULL REFERENCES pins(id) ON DELETE CASCADE,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    content TEXT NOT NULL,
    votes_count INTEGER NOT NULL DEFAULT 1,
    status VARCHAR(20) NOT NULL DEFAULT 'approved'
        CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_pin_tips_pin_votes ON pin_tips(pin_id, votes_count DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pin_tips_pin_status_votes ON pin_tips(pin_id, status, votes_count DESC, created_at DESC);

-- 12. USER_VIDEO_VOTES & USER_TIP_VOTES (Unicidade de voto por usuário)
CREATE TABLE IF NOT EXISTS user_video_votes (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    video_id BIGINT NOT NULL REFERENCES pin_videos(id) ON DELETE CASCADE,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    CONSTRAINT uq_user_video_votes_user_video UNIQUE (user_id, video_id)
);
CREATE INDEX IF NOT EXISTS idx_user_video_votes_video_id ON user_video_votes(video_id);

CREATE TABLE IF NOT EXISTS user_tip_votes (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tip_id BIGINT NOT NULL REFERENCES pin_tips(id) ON DELETE CASCADE,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    CONSTRAINT uq_user_tip_votes_user_tip UNIQUE (user_id, tip_id)
);
CREATE INDEX IF NOT EXISTS idx_user_tip_votes_tip_id ON user_tip_votes(tip_id);

-- 13. STORE_ITEMS (Itens e Roupas de Lojas Conectadas ao Mapa)
CREATE TABLE IF NOT EXISTS store_items (
    id BIGSERIAL PRIMARY KEY,
    slug VARCHAR(160) NOT NULL UNIQUE,
    store_pin_id BIGINT NOT NULL REFERENCES pins(id) ON DELETE CASCADE,
    character_code VARCHAR(20) NOT NULL
        CHECK (character_code IN ('lucia', 'jason', 'unisex')),
    slot_code VARCHAR(30) NOT NULL
        CHECK (slot_code IN ('head', 'eyewear', 'top', 'outerwear', 'bottom', 'footwear', 'accessory', 'hair', 'tattoo')),
    name_pt VARCHAR(160) NOT NULL,
    name_en VARCHAR(160),
    brand_name VARCHAR(120),
    price_usd INTEGER NOT NULL DEFAULT 0 CHECK (price_usd >= 0),
    color_name_pt VARCHAR(80),
    color_name_en VARCHAR(80),
    image_url TEXT,
    unlock_requirement_pt TEXT,
    unlock_requirement_en TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'approved'
        CHECK (status IN ('pending', 'approved', 'rejected')),
    verified BOOLEAN NOT NULL DEFAULT false,
    submitted_by_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_store_items_store_pin ON store_items(store_pin_id);
CREATE INDEX IF NOT EXISTS idx_store_items_char_slot ON store_items(character_code, slot_code);
CREATE INDEX IF NOT EXISTS idx_store_items_status ON store_items(status);

-- 14. OUTFITS, OUTFIT_ITEMS, USER_SAVED_OUTFITS & USER_OUTFIT_VOTES
CREATE TABLE IF NOT EXISTS outfits (
    id BIGSERIAL PRIMARY KEY,
    slug VARCHAR(160) NOT NULL UNIQUE,
    author_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    character_code VARCHAR(20) NOT NULL
        CHECK (character_code IN ('lucia', 'jason', 'unisex')),
    title_pt VARCHAR(160) NOT NULL,
    title_en VARCHAR(160),
    description_pt TEXT,
    description_en TEXT,
    style_tag VARCHAR(40) NOT NULL DEFAULT 'streetwear',
    total_price_usd INTEGER NOT NULL DEFAULT 0 CHECK (total_price_usd >= 0),
    cover_image_url TEXT,
    image_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
    video_url TEXT,
    votes_count INTEGER NOT NULL DEFAULT 1,
    saves_count INTEGER NOT NULL DEFAULT 0,
    featured BOOLEAN NOT NULL DEFAULT false,
    verified BOOLEAN NOT NULL DEFAULT false,
    status VARCHAR(20) NOT NULL DEFAULT 'approved'
        CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
ALTER TABLE outfits ADD COLUMN IF NOT EXISTS image_urls JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE outfits ADD COLUMN IF NOT EXISTS video_url TEXT;
CREATE INDEX IF NOT EXISTS idx_outfits_char_status ON outfits(character_code, status);
CREATE INDEX IF NOT EXISTS idx_outfits_votes ON outfits(votes_count DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_outfits_author ON outfits(author_user_id);

CREATE TABLE IF NOT EXISTS outfit_items (
    id BIGSERIAL PRIMARY KEY,
    outfit_id BIGINT NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
    store_item_id BIGINT NOT NULL REFERENCES store_items(id) ON DELETE CASCADE,
    slot_code VARCHAR(30) NOT NULL
        CHECK (slot_code IN ('head', 'eyewear', 'top', 'outerwear', 'bottom', 'footwear', 'accessory', 'hair', 'tattoo')),
    sort_order INTEGER NOT NULL DEFAULT 0,
    notes_pt TEXT,
    notes_en TEXT,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    CONSTRAINT uq_outfit_items_outfit_item UNIQUE (outfit_id, store_item_id)
);
CREATE INDEX IF NOT EXISTS idx_outfit_items_outfit_id ON outfit_items(outfit_id);

CREATE TABLE IF NOT EXISTS user_saved_outfits (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    outfit_id BIGINT NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    CONSTRAINT uq_user_saved_outfits_user_outfit UNIQUE (user_id, outfit_id)
);
CREATE INDEX IF NOT EXISTS idx_user_saved_outfits_outfit_id ON user_saved_outfits(outfit_id);

CREATE TABLE IF NOT EXISTS user_outfit_votes (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    outfit_id BIGINT NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    CONSTRAINT uq_user_outfit_votes_user_outfit UNIQUE (user_id, outfit_id)
);
CREATE INDEX IF NOT EXISTS idx_user_outfit_votes_outfit_id ON user_outfit_votes(outfit_id);

-- 15. VEHICLES, VEHICLE_LOCATIONS & USER_GARAGE_VEHICLES
CREATE TABLE IF NOT EXISTS vehicles (
    id BIGSERIAL PRIMARY KEY,
    slug VARCHAR(160) NOT NULL UNIQUE,
    manufacturer VARCHAR(100) NOT NULL,
    model_name VARCHAR(160) NOT NULL,
    vehicle_class VARCHAR(30) NOT NULL
        CHECK (vehicle_class IN ('super', 'sports', 'muscle', 'suv', 'motorcycle', 'boat', 'aircraft', 'offroad', 'compact')),
    acquisition_method VARCHAR(30) NOT NULL DEFAULT 'street_steal'
        CHECK (acquisition_method IN ('street_steal', 'dealership', 'secret_spawn', 'mission_reward', 'rental')),
    price_usd INTEGER CHECK (price_usd IS NULL OR price_usd >= 0),
    top_speed_mph INTEGER CHECK (top_speed_mph IS NULL OR top_speed_mph >= 0),
    acceleration_score INTEGER CHECK (acceleration_score IS NULL OR (acceleration_score >= 1 AND acceleration_score <= 100)),
    handling_score INTEGER CHECK (handling_score IS NULL OR (handling_score >= 1 AND handling_score <= 100)),
    key_cloner_required BOOLEAN NOT NULL DEFAULT false,
    waink_compatible BOOLEAN NOT NULL DEFAULT false,
    recommended_mod_shop_pin_id BIGINT REFERENCES pins(id) ON DELETE SET NULL,
    image_url TEXT,
    image_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
    video_url TEXT,
    description_pt TEXT NOT NULL,
    description_en TEXT,
    votes_count INTEGER NOT NULL DEFAULT 0,
    author_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    verified BOOLEAN NOT NULL DEFAULT false,
    status VARCHAR(20) NOT NULL DEFAULT 'approved'
        CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS author_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'approved'
    CHECK (status IN ('pending', 'approved', 'rejected'));
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS image_urls JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS video_url TEXT;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS votes_count INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_vehicles_class ON vehicles(vehicle_class);
CREATE INDEX IF NOT EXISTS idx_vehicles_method ON vehicles(acquisition_method);
CREATE INDEX IF NOT EXISTS idx_vehicles_mod_shop ON vehicles(recommended_mod_shop_pin_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_status ON vehicles(status);
CREATE INDEX IF NOT EXISTS idx_vehicles_author_id ON vehicles(author_user_id);

CREATE TABLE IF NOT EXISTS vehicle_locations (
    id BIGSERIAL PRIMARY KEY,
    vehicle_id BIGINT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    pin_id BIGINT NOT NULL REFERENCES pins(id) ON DELETE CASCADE,
    spawn_type VARCHAR(30) NOT NULL DEFAULT 'fixed'
        CHECK (spawn_type IN ('fixed', 'random_traffic', 'dealership', 'mission', 'mod_shop')),
    condition_pt TEXT,
    condition_en TEXT,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    CONSTRAINT uq_vehicle_locations_vehicle_pin UNIQUE (vehicle_id, pin_id)
);
CREATE INDEX IF NOT EXISTS idx_vehicle_locations_pin_id ON vehicle_locations(pin_id);

CREATE TABLE IF NOT EXISTS user_garage_vehicles (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vehicle_id BIGINT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    nickname VARCHAR(80),
    owned_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    CONSTRAINT uq_user_garage_user_vehicle UNIQUE (user_id, vehicle_id)
);
CREATE INDEX IF NOT EXISTS idx_user_garage_vehicle_id ON user_garage_vehicles(vehicle_id);

CREATE TABLE IF NOT EXISTS user_vehicle_votes (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vehicle_id BIGINT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    CONSTRAINT uq_user_vehicle_votes_user_vehicle UNIQUE (user_id, vehicle_id)
);
CREATE INDEX IF NOT EXISTS idx_user_vehicle_votes_vehicle_id ON user_vehicle_votes(vehicle_id);

-- 16. EASTER_EGG_GUIDES, EASTER_EGG_STEPS & USER_EASTER_EGG_PROGRESS
CREATE TABLE IF NOT EXISTS easter_egg_guides (
    id BIGSERIAL PRIMARY KEY,
    slug VARCHAR(160) NOT NULL UNIQUE,
    pin_id BIGINT NOT NULL REFERENCES pins(id) ON DELETE CASCADE,
    category_code VARCHAR(40) NOT NULL
        CHECK (category_code IN ('myth', 'reference', 'ufo', 'secret_event', 'underwater')),
    difficulty VARCHAR(20) NOT NULL DEFAULT 'medium'
        CHECK (difficulty IN ('easy', 'medium', 'hard', 'secret')),
    title_pt VARCHAR(180) NOT NULL,
    title_en VARCHAR(180),
    summary_pt TEXT NOT NULL,
    summary_en TEXT,
    trigger_time_window VARCHAR(60),
    trigger_weather VARCHAR(60),
    chapter_requirement_pt VARCHAR(140),
    chapter_requirement_en VARCHAR(140),
    reward_description_pt TEXT,
    reward_description_en TEXT,
    cover_image_url TEXT,
    image_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
    video_url TEXT,
    votes_count INTEGER NOT NULL DEFAULT 0,
    author_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    spoiler_warning BOOLEAN NOT NULL DEFAULT false,
    verified BOOLEAN NOT NULL DEFAULT false,
    status VARCHAR(20) NOT NULL DEFAULT 'approved'
        CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
ALTER TABLE easter_egg_guides ADD COLUMN IF NOT EXISTS cover_image_url TEXT;
ALTER TABLE easter_egg_guides ADD COLUMN IF NOT EXISTS author_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE easter_egg_guides ADD COLUMN IF NOT EXISTS image_urls JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE easter_egg_guides ADD COLUMN IF NOT EXISTS video_url TEXT;
ALTER TABLE easter_egg_guides ADD COLUMN IF NOT EXISTS votes_count INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_easter_egg_guides_pin_id ON easter_egg_guides(pin_id);
CREATE INDEX IF NOT EXISTS idx_easter_egg_guides_cat_diff ON easter_egg_guides(category_code, difficulty);
CREATE INDEX IF NOT EXISTS idx_easter_egg_guides_author_id ON easter_egg_guides(author_user_id);

CREATE TABLE IF NOT EXISTS easter_egg_steps (
    id BIGSERIAL PRIMARY KEY,
    guide_id BIGINT NOT NULL REFERENCES easter_egg_guides(id) ON DELETE CASCADE,
    step_order INTEGER NOT NULL CHECK (step_order > 0),
    title_pt VARCHAR(160) NOT NULL,
    title_en VARCHAR(160),
    instruction_pt TEXT NOT NULL,
    instruction_en TEXT,
    action_verb VARCHAR(40) NOT NULL DEFAULT 'visit',
    required_item_pt VARCHAR(120),
    required_item_en VARCHAR(120),
    pin_id BIGINT REFERENCES pins(id) ON DELETE SET NULL,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    CONSTRAINT uq_easter_egg_steps_guide_order UNIQUE (guide_id, step_order)
);
CREATE INDEX IF NOT EXISTS idx_easter_egg_steps_pin_id ON easter_egg_steps(pin_id);

CREATE TABLE IF NOT EXISTS user_easter_egg_progress (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    guide_id BIGINT NOT NULL REFERENCES easter_egg_guides(id) ON DELETE CASCADE,
    step_id BIGINT NOT NULL REFERENCES easter_egg_steps(id) ON DELETE CASCADE,
    completed_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    CONSTRAINT uq_user_ee_progress_user_step UNIQUE (user_id, step_id)
);
CREATE INDEX IF NOT EXISTS idx_user_ee_progress_user_guide ON user_easter_egg_progress(user_id, guide_id);

CREATE TABLE IF NOT EXISTS user_easter_egg_votes (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    guide_id BIGINT NOT NULL REFERENCES easter_egg_guides(id) ON DELETE CASCADE,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    CONSTRAINT uq_user_ee_votes_user_guide UNIQUE (user_id, guide_id)
);
CREATE INDEX IF NOT EXISTS idx_user_ee_votes_guide_id ON user_easter_egg_votes(guide_id);

-- 17. USER_PERSONAL_NOTES (Anotações pessoais privadas por usuário e item)
CREATE TABLE IF NOT EXISTS user_personal_notes (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_type VARCHAR(30) NOT NULL
        CHECK (target_type IN ('pin', 'outfit', 'vehicle', 'easter_egg', 'cheat')),
    target_slug VARCHAR(180) NOT NULL,
    target_title VARCHAR(200),
    content TEXT NOT NULL,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    CONSTRAINT uq_user_personal_notes_target UNIQUE (user_id, target_type, target_slug)
);
CREATE INDEX IF NOT EXISTS idx_user_personal_notes_user_updated ON user_personal_notes(user_id, updated_at DESC);

-- 18. USER_SAVE_SLOTS & USER_PROGRESS_ENTRIES (Hub 100%, Fauna, Trofeus, Desafios & Multi-Save)
CREATE TABLE IF NOT EXISTS user_save_slots (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(60) NOT NULL DEFAULT 'Main Save',
    is_default BOOLEAN NOT NULL DEFAULT false,
    share_slug VARCHAR(48) NOT NULL UNIQUE,
    is_public BOOLEAN NOT NULL DEFAULT true,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_user_save_slots_user_id ON user_save_slots(user_id, is_default DESC, created_at ASC);

CREATE TABLE IF NOT EXISTS user_progress_entries (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    save_slot_id BIGINT NOT NULL REFERENCES user_save_slots(id) ON DELETE CASCADE,
    domain_type VARCHAR(32) NOT NULL
        CONSTRAINT chk_user_progress_domain_type CHECK (domain_type IN ('track', 'collectible_set', 'vehicle_collection', 'wildlife', 'trophy', 'challenge', 'story_mission', 'ending')),
    item_slug VARCHAR(160) NOT NULL,
    completed_count INTEGER NOT NULL DEFAULT 0 CHECK (completed_count >= 0),
    completed BOOLEAN NOT NULL DEFAULT false,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    CONSTRAINT uq_user_progress_slot_domain_slug UNIQUE (save_slot_id, domain_type, item_slug)
);
CREATE INDEX IF NOT EXISTS idx_user_progress_entries_user_slot ON user_progress_entries(user_id, save_slot_id, domain_type);

DO $$
BEGIN
  ALTER TABLE user_progress_entries DROP CONSTRAINT IF EXISTS user_progress_entries_domain_type_check;
  ALTER TABLE user_progress_entries DROP CONSTRAINT IF EXISTS chk_user_progress_domain_type;
  ALTER TABLE user_progress_entries
    ADD CONSTRAINT chk_user_progress_domain_type
    CHECK (domain_type IN ('track', 'collectible_set', 'vehicle_collection', 'wildlife', 'trophy', 'challenge', 'story_mission', 'ending'));
END $$;

-- 19. AUTH_VERIFICATION_CODES (Códigos OTP de 6 dígitos hasheados: verificação, redefinição de senha e recuperação)
CREATE TABLE IF NOT EXISTS auth_verification_codes (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    purpose VARCHAR(32) NOT NULL
        CHECK (purpose IN ('email_verification', 'password_reset', 'account_recovery')),
    code_hash VARCHAR(64) NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
    expires_at BIGINT NOT NULL,
    consumed_at BIGINT,
    created_ip VARCHAR(45),
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_auth_verification_user_purpose ON auth_verification_codes(user_id, purpose, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_auth_verification_expires_at ON auth_verification_codes(expires_at);

-- 20. MAIL_DELIVERY_LOGS (Auditoria de e-mails transacionais, contato e campanhas — sem PII/corpo/OTP)
CREATE TABLE IF NOT EXISTS mail_delivery_logs (
    id BIGSERIAL PRIMARY KEY,
    direction VARCHAR(16) NOT NULL DEFAULT 'outbound'
        CHECK (direction IN ('outbound', 'inbound')),
    category VARCHAR(48) NOT NULL
        CHECK (category IN ('email_verification', 'welcome', 'password_reset', 'account_recovery', 'verification_invite', 'contact_form', 'automated_campaign', 'system_other')),
    provider VARCHAR(24) NOT NULL
        CHECK (provider IN ('smtp', 'resend', 'noop')),
    status VARCHAR(16) NOT NULL
        CHECK (status IN ('delivered', 'failed', 'skipped')),
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    from_mailbox VARCHAR(160),
    recipient_domain VARCHAR(160),
    recipient_hash VARCHAR(64),
    department VARCHAR(32),
    language VARCHAR(16),
    message_id VARCHAR(255),
    latency_ms INTEGER NOT NULL DEFAULT 0 CHECK (latency_ms >= 0),
    error_message VARCHAR(500),
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_mail_delivery_logs_created_at ON mail_delivery_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mail_delivery_logs_cat_status ON mail_delivery_logs(category, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mail_delivery_logs_user_id ON mail_delivery_logs(user_id, created_at DESC);

-- 21. MAIL_MAILBOX_SNAPSHOTS (Resumo ao vivo por caixa @vcguide.com.br sincronizado do Stalwart via JMAP)
CREATE TABLE IF NOT EXISTS mail_mailbox_snapshots (
    id BIGSERIAL PRIMARY KEY,
    stalwart_account_id VARCHAR(64) NOT NULL,
    account_email VARCHAR(160) NOT NULL UNIQUE,
    inbox_total INTEGER NOT NULL DEFAULT 0 CHECK (inbox_total >= 0),
    inbox_unread INTEGER NOT NULL DEFAULT 0 CHECK (inbox_unread >= 0),
    sent_total INTEGER NOT NULL DEFAULT 0 CHECK (sent_total >= 0),
    junk_total INTEGER NOT NULL DEFAULT 0 CHECK (junk_total >= 0),
    trash_total INTEGER NOT NULL DEFAULT 0 CHECK (trash_total >= 0),
    drafts_total INTEGER NOT NULL DEFAULT 0 CHECK (drafts_total >= 0),
    total_emails INTEGER NOT NULL DEFAULT 0 CHECK (total_emails >= 0),
    last_sync_ok BOOLEAN NOT NULL DEFAULT true,
    last_error VARCHAR(500),
    synced_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_mail_mailbox_snapshots_synced_at ON mail_mailbox_snapshots(synced_at DESC);

-- 22. MAIL_SERVER_MESSAGES (Metadados deduplicados de e-mails recebidos/enviados no Stalwart — sem assunto/corpo)
CREATE TABLE IF NOT EXISTS mail_server_messages (
    id BIGSERIAL PRIMARY KEY,
    stalwart_account_id VARCHAR(64) NOT NULL,
    stalwart_email_id VARCHAR(128) NOT NULL,
    account_email VARCHAR(160) NOT NULL,
    direction VARCHAR(16) NOT NULL
        CHECK (direction IN ('inbound', 'outbound')),
    folder_role VARCHAR(32) NOT NULL DEFAULT 'inbox'
        CHECK (folder_role IN ('inbox', 'sent', 'junk', 'trash', 'drafts', 'other')),
    from_domain VARCHAR(160),
    to_domain VARCHAR(160),
    is_unread BOOLEAN NOT NULL DEFAULT false,
    is_junk BOOLEAN NOT NULL DEFAULT false,
    size_bytes INTEGER NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
    received_at BIGINT NOT NULL,
    synced_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    CONSTRAINT uq_mail_server_messages_acc_email UNIQUE (stalwart_account_id, stalwart_email_id)
);
CREATE INDEX IF NOT EXISTS idx_mail_server_messages_dir_received ON mail_server_messages(direction, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_mail_server_messages_account_dir ON mail_server_messages(account_email, direction, received_at DESC);

-- Atualiza constraint de categoria em mail_delivery_logs para incluir automated_campaign de forma idempotente
DO $$
DECLARE
  c_name text;
BEGIN
  FOR c_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'mail_delivery_logs'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%category%'
  LOOP
    EXECUTE format('ALTER TABLE mail_delivery_logs DROP CONSTRAINT IF EXISTS %I', c_name);
  END LOOP;
  ALTER TABLE mail_delivery_logs
    ADD CONSTRAINT chk_mail_delivery_logs_category
    CHECK (category IN ('email_verification', 'welcome', 'password_reset', 'account_recovery', 'verification_invite', 'contact_form', 'automated_campaign', 'system_other'));
END $$;

-- 23. AUTOMATED_EMAIL_TEMPLATES (Templates editáveis de e-mails automáticos no painel Admin)
CREATE TABLE IF NOT EXISTS automated_email_templates (
    id BIGSERIAL PRIMARY KEY,
    slug VARCHAR(80) NOT NULL UNIQUE,
    name VARCHAR(140) NOT NULL,
    description VARCHAR(400) NOT NULL DEFAULT '',
    subject VARCHAR(200) NOT NULL,
    html_body TEXT NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT true,
    schedule_cron VARCHAR(64),
    last_test_sent_at BIGINT,
    last_broadcast_at BIGINT,
    last_broadcast_count INTEGER NOT NULL DEFAULT 0 CHECK (last_broadcast_count >= 0),
    updated_by_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
    updated_at BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_automated_email_templates_slug ON automated_email_templates(slug);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gta6maps_grafana_ro') THEN
    GRANT SELECT ON neighborhoods, user_save_slots, user_progress_entries, mail_delivery_logs, mail_mailbox_snapshots, mail_server_messages TO gta6maps_grafana_ro;
    REVOKE SELECT ON TABLE auth_verification_codes FROM gta6maps_grafana_ro;
    GRANT SELECT (id, user_id, purpose, attempts, max_attempts, expires_at, consumed_at, created_at) ON TABLE auth_verification_codes TO gta6maps_grafana_ro;
    GRANT SELECT (email_verified_at, welcome_email_sent_at, verification_nudge_sent_at) ON TABLE users TO gta6maps_grafana_ro;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vcguide_grafana_ro') THEN
    GRANT SELECT ON neighborhoods, user_save_slots, user_progress_entries, mail_delivery_logs, mail_mailbox_snapshots, mail_server_messages TO vcguide_grafana_ro;
    REVOKE SELECT ON TABLE auth_verification_codes FROM vcguide_grafana_ro;
    GRANT SELECT (id, user_id, purpose, attempts, max_attempts, expires_at, consumed_at, created_at) ON TABLE auth_verification_codes TO vcguide_grafana_ro;
    GRANT SELECT (email_verified_at, welcome_email_sent_at, verification_nudge_sent_at) ON TABLE users TO vcguide_grafana_ro;
  END IF;
END $$;
