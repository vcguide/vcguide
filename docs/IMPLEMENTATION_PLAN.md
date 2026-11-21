# Plano de Implementação — Banco de Dados, Usuários/Sessões/Cargos, Framework Errors/Messages/Translates, Assets & Deploy Online

> **Status Atual:** Implementado localmente e pronto para deploy online na VPS (`198.89.99.42:3400` Front-End / `198.89.99.42:3401` Back-End).

---

## 1. Modelagem Relacional 100% Numérica (`BIGSERIAL` + `BIGINT` Epoch ms)

- **`users` (`id BIGSERIAL PK 1, 2, 3...`)**:
  - `username` (`@` único case-insensitive via `uq_users_username_lower`), `display_name`, `email` (obrigatório, único case-insensitive via `uq_users_email_lower`, permitindo login com `@username` ou `email`), `password_hash` (`bcryptjs` salt 12).
  - Telemetria completa: `first_login`, `last_login`, `first_ip`, `last_ip`, `registered_ip`, `ip_history` (JSONB), `first_proxy`, `last_proxy`, `first_version`, `last_version`, `first_platform`, `last_platform`, `last_session_id` (FK circular `fk_users_last_session`).
  - Controle: `role_id` (`REFERENCES roles(id)`), `plan` (`free`, `vip`, `administration`), `status` (`active`, `pending_verification`, `suspended`, `banned`, `deleted`), `preferred_language`, `registered_at`, `created_at`, `updated_at`.
  - Tabela 1:1 `users_preferences` (`fast_login`, `hide_found_pins`, `default_map_layer`) e `user_oauth_accounts` (`user_id BIGINT`) para futura vinculação Google/Discord.
- **`users_sessions` (`id BIGSERIAL PK`)**:
  - `session_uuid` (para `jti` do JWT e cache Redis `<1ms` em `gta6maps:session:<uuid>`), `user_id` (`REFERENCES users(id) ON DELETE CASCADE`), `proxy_id`, `login_time`, `logout_time`, `duration` (`logout_time - login_time`), `status` (`active`, `expired`, `revoked`), `ip`, `version`, `platform`, `user_agent`, `expires_at`, `created_at`, `updated_at`.
- **Sistema Extensível de Cargos (`roles`, `user_roles`, `role_history`)**:
  - Cargos iniciais definidos em `config/roles.config.json` (`member`, `vip`, `creator`, `cartographer`, `moderator`, `admin`, `owner`) e extensíveis via JSON ou `/v1/admin/roles`.
- **Domínio do Mapa & Auditoria**: `regions`, `categories`, `pins`, `pin_videos`, `pin_submissions`, `user_checklists`, `cheat_codes` e `log_errors` — todos usando `BIGSERIAL` e FKs estritas para `users(id)`.
- **Auto-Inicialização no Boot**: `DatabaseInitializer` aplica `schema.sql` (`pgcrypto`, `unaccent`, `pg_trgm`) e faz seed idempotente de `roles`, `regions` e `categories` a partir de `config/*.config.json`.

---

## 2. Framework Unificado de `Errors`, `Messages` & `Translates` (100% JSON)

- **Translates sem Banco de Dados (`config/locales/*.json`)**:
  - `TranslationService` (`backend/src/shared/translations/TranslationService.ts`) carrega todos os `.json` de `config/locales/` em memória (`O(1)` lookup, interpolação `{campo}` e `%s`) e expõe `GET /v1/public/translations` e `GET /v1/public/translations/:lang`.
  - No front-end, `TranslationProvider` + `useTranslation()` (`frontend/src/context/TranslationContext.tsx`) hidratam do servidor sem flash e alternam idiomas sem query SQL.
- **Messages (`MessageResponseBuilder`)**: envelope padrão `{ ok: true, code, messageKey, message, data, timestamp }`.
- **Errors (`AppError` RFC 9457 + `ErrorAuditor` + `ErrorMapper`)**: respostas `application/problem+json` traduzidas automaticamente por `X-Language`/`Accept-Language`, com `incidentId` UUID persistido em `log_errors` (trava anti-recursão + fallback `23503`).

---

## 3. Assets Físicos & Validador Automatizado

- Todos os **25 assets** referenciados em `config/assets.config.json` existem fisicamente em `frontend/public/` (logos `logo-dark.svg`/`logo-light.svg`/`og-default.svg`, placeholders, spritesheet e **17 ícones SVG** por categoria) e são validados no CI pelo comando `npm run validate:assets`.

---

## 4. Próximos Passos para Construção do Site (Pós-Deploy Online)

1. **Sprint 2 — Motor de Mapa Interativo (`/mapa`)**:
   - Endpoints `GET /v1/public/pins` (GeoJSON cacheado em `gta6maps:pins:published:v1`) e `GET /v1/public/pins/:slug`.
   - Componente client-only `LeonidaMap` (`MapLibre GL JS v6`, `setWorkerUrl`, projeção planar `identity`, GPU Sprite Atlas, `setFeatureState`) + Sidebar Vice City (Desktop) e Bottom Sheet (Mobile).
2. **Sprint 3 — Guias Curtos em Vídeo (Lazy Facade) + Checklist Híbrido**:
   - `VideoFacadeCard` para YouTube/Shorts (`?start=`), TikTok e Reels com **crédito visível aos criadores brasileiros**.
   - Checklist instantâneo em `localStorage` (`Zustand`) sincronizado na nuvem ao fazer login (`POST /v1/checklist/sync` com `CoordinateUtils.mergeChecklists`).
3. **Sprint 4 — Comunidade BR, Moderação & SEO Programático PT-BR**:
   - Fluxo *"Sugerir Ponto / Enviar Vídeo"* clicando no mapa + rate limit Redis + fila `/admin/moderacao` protegida por cargo.
   - Rotas indexáveis `/locais/[slug]`, `/categorias/[slug]`, `/regioes/[slug]` e `/codigos-de-trapaca/[plataforma]` com `VideoObject` JSON-LD e Core Web Vitals.
