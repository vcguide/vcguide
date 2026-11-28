# Data Model Specification: 002 — Lojinhas, Roupas & Outfits, Veículos e Guias de Easter Eggs

Todas as tabelas seguem integralmente o padrão PostgreSQL 100% Numérico (`BIGSERIAL PRIMARY KEY`, `BIGINT` epoch ms, PK/FK estritos e checks explícitos) com paridade absoluta entre `backend/src/infrastructure/database/schema.sql` e `backend/src/infrastructure/database/schema.ts`.

---

## 1. Pilar Fashion: Lojas, Peças & Outfits

### 1.1 `store_items`
- `id` `BIGSERIAL PRIMARY KEY`
- `slug` `VARCHAR(160) NOT NULL UNIQUE`
- `store_pin_id` `BIGINT NOT NULL REFERENCES pins(id) ON DELETE CASCADE`
- `character_code` `VARCHAR(20) NOT NULL CHECK (character_code IN ('lucia', 'jason', 'unisex'))`
- `slot_code` `VARCHAR(30) NOT NULL CHECK (slot_code IN ('head', 'eyewear', 'top', 'outerwear', 'bottom', 'footwear', 'accessory', 'hair', 'tattoo'))`
- `name_pt` `VARCHAR(160) NOT NULL`
- `name_en` `VARCHAR(160)`
- `brand_name` `VARCHAR(120)`
- `price_usd` `INTEGER NOT NULL DEFAULT 0 CHECK (price_usd >= 0)`
- `color_name_pt` `VARCHAR(80)`
- `color_name_en` `VARCHAR(80)`
- `image_url` `TEXT`
- `unlock_requirement_pt` `TEXT`
- `unlock_requirement_en` `TEXT`
- `status` `VARCHAR(20) NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected'))`
- `verified` `BOOLEAN NOT NULL DEFAULT false`
- `submitted_by_user_id` `BIGINT REFERENCES users(id) ON DELETE SET NULL`
- `created_at` `BIGINT NOT NULL DEFAULT epoch_ms`
- `updated_at` `BIGINT NOT NULL DEFAULT epoch_ms`

### 1.2 `outfits`
- `id` `BIGSERIAL PRIMARY KEY`
- `slug` `VARCHAR(160) NOT NULL UNIQUE`
- `author_user_id` `BIGINT REFERENCES users(id) ON DELETE SET NULL`
- `character_code` `VARCHAR(20) NOT NULL CHECK (character_code IN ('lucia', 'jason', 'unisex'))`
- `title_pt` `VARCHAR(160) NOT NULL`
- `title_en` `VARCHAR(160)`
- `description_pt` `TEXT`
- `description_en` `TEXT`
- `style_tag` `VARCHAR(40) NOT NULL DEFAULT 'streetwear'`
- `total_price_usd` `INTEGER NOT NULL DEFAULT 0 CHECK (total_price_usd >= 0)`
- `cover_image_url` `TEXT`
- `votes_count` `INTEGER NOT NULL DEFAULT 1`
- `saves_count` `INTEGER NOT NULL DEFAULT 0`
- `featured` `BOOLEAN NOT NULL DEFAULT false`
- `verified` `BOOLEAN NOT NULL DEFAULT false`
- `status` `VARCHAR(20) NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected'))`
- `created_at` `BIGINT NOT NULL DEFAULT epoch_ms`
- `updated_at` `BIGINT NOT NULL DEFAULT epoch_ms`

### 1.3 `outfit_items`
- `id` `BIGSERIAL PRIMARY KEY`
- `outfit_id` `BIGINT NOT NULL REFERENCES outfits(id) ON DELETE CASCADE`
- `store_item_id` `BIGINT NOT NULL REFERENCES store_items(id) ON DELETE CASCADE`
- `slot_code` `VARCHAR(30) NOT NULL CHECK (slot_code IN ('head', 'eyewear', 'top', 'outerwear', 'bottom', 'footwear', 'accessory', 'hair', 'tattoo'))`
- `sort_order` `INTEGER NOT NULL DEFAULT 0`
- `notes_pt` `TEXT`
- `notes_en` `TEXT`
- `created_at` `BIGINT NOT NULL DEFAULT epoch_ms`
- `CONSTRAINT uq_outfit_items_outfit_item UNIQUE (outfit_id, store_item_id)`

### 1.4 `user_saved_outfits` & `user_outfit_votes`
- `user_saved_outfits`: `(id BIGSERIAL PK, user_id FK CASCADE, outfit_id FK CASCADE, created_at BIGINT)`, `UNIQUE (user_id, outfit_id)`
- `user_outfit_votes`: `(id BIGSERIAL PK, user_id FK CASCADE, outfit_id FK CASCADE, created_at BIGINT)`, `UNIQUE (user_id, outfit_id)`

---

## 2. Pilar Veículos & Garagem

### 2.1 `vehicles`
- `id` `BIGSERIAL PRIMARY KEY`
- `slug` `VARCHAR(160) NOT NULL UNIQUE`
- `manufacturer` `VARCHAR(100) NOT NULL`
- `model_name` `VARCHAR(160) NOT NULL`
- `vehicle_class` `VARCHAR(30) NOT NULL CHECK (vehicle_class IN ('super', 'sports', 'muscle', 'suv', 'motorcycle', 'boat', 'aircraft', 'offroad', 'compact'))`
- `acquisition_method` `VARCHAR(30) NOT NULL DEFAULT 'street_steal' CHECK (acquisition_method IN ('street_steal', 'dealership', 'secret_spawn', 'mission_reward', 'rental'))`
- `price_usd` `INTEGER CHECK (price_usd IS NULL OR price_usd >= 0)`
- `top_speed_mph` `INTEGER CHECK (top_speed_mph IS NULL OR top_speed_mph >= 0)`
- `acceleration_score` `INTEGER CHECK (acceleration_score IS NULL OR (acceleration_score >= 1 AND acceleration_score <= 100))`
- `handling_score` `INTEGER CHECK (handling_score IS NULL OR (handling_score >= 1 AND handling_score <= 100))`
- `key_cloner_required` `BOOLEAN NOT NULL DEFAULT false`
- `waink_compatible` `BOOLEAN NOT NULL DEFAULT false`
- `recommended_mod_shop_pin_id` `BIGINT REFERENCES pins(id) ON DELETE SET NULL`
- `image_url` `TEXT`
- `description_pt` `TEXT NOT NULL`
- `description_en` `TEXT`
- `verified` `BOOLEAN NOT NULL DEFAULT false`
- `created_at` `BIGINT NOT NULL DEFAULT epoch_ms`
- `updated_at` `BIGINT NOT NULL DEFAULT epoch_ms`

### 2.2 `vehicle_locations`
- `id` `BIGSERIAL PRIMARY KEY`
- `vehicle_id` `BIGINT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE`
- `pin_id` `BIGINT NOT NULL REFERENCES pins(id) ON DELETE CASCADE`
- `spawn_type` `VARCHAR(30) NOT NULL DEFAULT 'fixed' CHECK (spawn_type IN ('fixed', 'random_traffic', 'dealership', 'mission', 'mod_shop'))`
- `condition_pt` `TEXT`
- `condition_en` `TEXT`
- `created_at` `BIGINT NOT NULL DEFAULT epoch_ms`
- `CONSTRAINT uq_vehicle_locations_vehicle_pin UNIQUE (vehicle_id, pin_id)`

### 2.3 `user_garage_vehicles`
- `id` `BIGSERIAL PRIMARY KEY`
- `user_id` `BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE`
- `vehicle_id` `BIGINT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE`
- `nickname` `VARCHAR(80)`
- `owned_at` `BIGINT NOT NULL DEFAULT epoch_ms`
- `CONSTRAINT uq_user_garage_user_vehicle UNIQUE (user_id, vehicle_id)`

---

## 3. Pilar Easter Eggs & Guias Passo a Passo

### 3.1 `easter_egg_guides`
- `id` `BIGSERIAL PRIMARY KEY`
- `slug` `VARCHAR(160) NOT NULL UNIQUE`
- `pin_id` `BIGINT NOT NULL REFERENCES pins(id) ON DELETE CASCADE`
- `category_code` `VARCHAR(40) NOT NULL CHECK (category_code IN ('myth', 'reference', 'ufo', 'secret_event', 'underwater'))`
- `difficulty` `VARCHAR(20) NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard', 'secret'))`
- `title_pt` `VARCHAR(180) NOT NULL`
- `title_en` `VARCHAR(180)`
- `summary_pt` `TEXT NOT NULL`
- `summary_en` `TEXT`
- `trigger_time_window` `VARCHAR(60)`
- `trigger_weather` `VARCHAR(60)`
- `chapter_requirement_pt` `VARCHAR(140)`
- `chapter_requirement_en` `VARCHAR(140)`
- `reward_description_pt` `TEXT`
- `reward_description_en` `TEXT`
- `spoiler_warning` `BOOLEAN NOT NULL DEFAULT false`
- `verified` `BOOLEAN NOT NULL DEFAULT false`
- `status` `VARCHAR(20) NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected'))`
- `created_at` `BIGINT NOT NULL DEFAULT epoch_ms`
- `updated_at` `BIGINT NOT NULL DEFAULT epoch_ms`

### 3.2 `easter_egg_steps`
- `id` `BIGSERIAL PRIMARY KEY`
- `guide_id` `BIGINT NOT NULL REFERENCES easter_egg_guides(id) ON DELETE CASCADE`
- `step_order` `INTEGER NOT NULL CHECK (step_order > 0)`
- `title_pt` `VARCHAR(160) NOT NULL`
- `title_en` `VARCHAR(160)`
- `instruction_pt` `TEXT NOT NULL`
- `instruction_en` `TEXT`
- `action_verb` `VARCHAR(40) NOT NULL DEFAULT 'visit'`
- `required_item_pt` `VARCHAR(120)`
- `required_item_en` `VARCHAR(120)`
- `pin_id` `BIGINT REFERENCES pins(id) ON DELETE SET NULL`
- `created_at` `BIGINT NOT NULL DEFAULT epoch_ms`
- `CONSTRAINT uq_easter_egg_steps_guide_order UNIQUE (guide_id, step_order)`

### 3.3 `user_easter_egg_progress`
- `id` `BIGSERIAL PRIMARY KEY`
- `user_id` `BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE`
- `guide_id` `BIGINT NOT NULL REFERENCES easter_egg_guides(id) ON DELETE CASCADE`
- `step_id` `BIGINT NOT NULL REFERENCES easter_egg_steps(id) ON DELETE CASCADE`
- `completed_at` `BIGINT NOT NULL DEFAULT epoch_ms`
- `CONSTRAINT uq_user_ee_progress_user_step UNIQUE (user_id, step_id)`
