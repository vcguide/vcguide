# Data Model & Cache Architecture: Blindagem Arquitetural & Completude Operacional

- **Feature Slug:** `001-platform-hardening-evolution`
- **Status:** `Planned`
- **Owner Skill Chain:** `spec-architect` -> `gta6maps-postgres`, `gta6maps-redis`, `drizzle-best-practices`, `postgres-best-practices`, `redis-core`
- **Escopo Estrito:** Zero novas tabelas de produto. Reconciliação 100% `schema.sql` ↔ Drizzle `schema.ts` (`drizzle-orm@^0.45.4`), higiene de PK/FK/índices, transações atômicas, isolamento DIP em `Repositories` e endurecimento do modelo Redis `gta6maps:*`.

---

## 1. Princípios Constitucionais de Persistência (Artigos III & IV)

- **Identificadores Numéricos (`BIGSERIAL`):** Todas as tabelas mantêm `id BIGSERIAL PRIMARY KEY` (`mode: "number"`). **Exceção explícita documentada:** `users_preferences` usa relação estrita 1:1 com chave primária compartilhada `user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE`.
- **Timestamps Numéricos (`BIGINT` Epoch ms):** Todas as colunas temporais armazenam epoch em milissegundos (`Date.now()` no runtime e `DEFAULT (extract(epoch from now()) * 1000)::bigint` no SQL).
- **Integridade Referencial & Isolamento SQL:** Todas as chaves estrangeiras declaram explicitamente `ON DELETE CASCADE | RESTRICT | SET NULL`. Nenhuma query SQL ou operação Drizzle reside fora de `backend/src/repositories/` e `backend/src/infrastructure/database/`.
- **Stack Real Confirmada:** `drizzle-orm@^0.45.4` + `drizzle-kit@^0.31.11` + `pg@^8.23.1` + `ioredis@^6.0.0`. Todo código Drizzle deve usar a API 0.45.x (`pgTable`, `check`, `foreignKey`, `index().desc()`, `unique()`, `AnyPgColumn`).

---

## 2. Reconciliação Completa `schema.sql` ↔ Drizzle `schema.ts` (7 Categorias de Drift)

O arquivo [schema.sql](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/backend/src/infrastructure/database/schema.sql) e [schema.ts](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/backend/src/infrastructure/database/schema.ts) devem atingir **100% de paridade estrutural** para eliminar riscos destrutivos em `drizzle-kit`:

1. **Todas as 10 `CHECK` Constraints em `schema.ts` (usando `check` de `drizzle-orm/pg-core`):**
   - `users`: `chk_users_plan` (`plan IN ('free', 'vip', 'administration')`) e `chk_users_status` (`status IN ('active', 'pending_verification', 'suspended', 'banned', 'deleted')`).
   - `users_sessions`: `chk_users_sessions_status` (`status IN ('active', 'expired', 'revoked')`).
   - `user_roles`: `chk_user_roles_status` (`status IN ('active', 'pending', 'paused', 'expired', 'revoked')`).
   - `role_history`: `chk_role_history_action` (`action IN ('granted', 'revoked', 'expired', 'updated')`).
   - `pins`: `chk_pins_status` (`status IN ('published', 'pending', 'archived')`).
   - `pin_videos`: `chk_pin_videos_status` (`status IN ('pending', 'approved', 'rejected')`).
   - `pin_submissions`: `chk_pin_submissions_status` (`status IN ('pending', 'approved', 'rejected')`).
   - `log_errors`: `chk_log_errors_status` (`status IN ('OPEN', 'RESOLVED', 'IGNORED')`).
   - `pin_tips`: `chk_pin_tips_status` (`status IN ('pending', 'approved', 'rejected')`).

2. **6 Índices Ausentes em `schema.ts`:**
   - `idx_pins_title_trgm`: `index("idx_pins_title_trgm").using("gin", sql\`${table.titlePt} gin_trgm_ops\`)`
   - `idx_users_sessions_status_expires`: `index("idx_users_sessions_status_expires").on(table.status, table.expiresAt)`
   - `idx_pin_submissions_user_created`: `index("idx_pin_submissions_user_created").on(table.submittedByUserId, table.createdAt.desc())`
   - `idx_pins_game_photo_author`: `index("idx_pins_game_photo_author").on(table.gamePhotoAuthorId)`
   - `idx_pins_real_photo_author`: `index("idx_pins_real_photo_author").on(table.realPhotoAuthorId)`
   - `idx_pin_videos_submitter_status`: `index("idx_pin_videos_submitter_status").on(table.submittedByUserId, table.status)`

3. **12 Índices com Ordenação `DESC` Alinhada (`.desc()` no callback de tabela em `schema.ts`):**
   - `idx_role_history_user_created` (`userId, createdAt.desc()`)
   - `idx_log_errors_status_ts` (`status, timestamp.desc()`)
   - `idx_log_errors_timestamp` (`timestamp.desc()`)
   - `idx_analytics_events_created_at` (`createdAt.desc()`)
   - `idx_analytics_events_pin_ts` (`pinSlug, createdAt.desc()`)
   - `idx_analytics_events_type_ts` (`eventType, createdAt.desc()`)
   - `idx_analytics_events_session_ts` (`sessionKey, createdAt.desc()`)
   - `idx_analytics_events_category_ts` (`categorySlug, createdAt.desc()`)
   - `idx_analytics_events_region_ts` (`regionSlug, createdAt.desc()`)
   - `idx_api_request_logs_ts` (`createdAt.desc()`)
   - `idx_pin_tips_pin_votes` (`pinId, votesCount.desc(), createdAt.desc()`)
   - `idx_pin_tips_pin_status_votes` (`pinId, status, votesCount.desc(), createdAt.desc()`)

4. **32 Expressões `DEFAULT` em `schema.ts`:**
   - Helper compartilhado `epochMsNowDefault = sql\`(extract(epoch from now()) * 1000)::bigint\`` aplicado às 31 colunas de timestamp `BIGINT` nas 20 tabelas.
   - `users_sessions.sessionUuid`: `.default(sql\`gen_random_uuid()::text\`)`.

5. **FK Circular `fk_users_last_session` em `schema.ts`:**
   - Declarar na tabela `users` usando `foreignKey({ name: "fk_users_last_session", columns: [table.lastSessionId], foreignColumns: [usersSessions.id] }).onDelete("set null")` com tipagem `AnyPgColumn` no campo `lastSessionId`.

6. **Constraints `UNIQUE` de Votos (`user_video_votes` e `user_tip_votes`):**
   - Trocar `uniqueIndex(...)` em `schema.ts` por `unique("uq_user_video_votes_user_video").on(table.userId, table.videoId)` e `unique("uq_user_tip_votes_user_tip").on(table.userId, table.tipId)`, espelhando exatamente `CONSTRAINT ... UNIQUE` de `schema.sql`.

7. **Extensões & Estratégia de Migration:**
   - Documentar que `pgcrypto`, `unaccent` e `pg_trgm` permanecem gerenciadas pelo bootstrap idempotente de `schema.sql`, e alinhar `backend/drizzle.config.ts` / pasta `backend/drizzle/` com um snapshot baseline ou script seguro de verificação de paridade CI para impedir uso acidental de `db:push` destrutivo.

---

## 3. Higiene de Índices & Chaves Estrangeiras (`schema.sql` + `schema.ts`)

| Ação | Nome do Índice | Tabela / Colunas | Justificativa Técnica |
| :--- | :--- | :--- | :--- |
| **DROP** | `idx_user_checklists_user_id` | `user_checklists(user_id)` | Redundante: coberto pelo prefixo esquerdo do índice único `uq_user_checklists_user_pin(user_id, pin_id)`. Reduz amplificação de escrita. |
| **ADD** | `idx_user_checklists_pin_id` | `user_checklists(pin_id)` | Evita sequential scan quando `pins` sofre `ON DELETE CASCADE`. |
| **ADD** | `idx_pin_submissions_target_pin_id` | `pin_submissions(target_pin_id)` | Acelera `ON DELETE SET NULL` em `pins` e buscas por submissões de um pino. |
| **ADD** | `idx_user_video_votes_video_id` | `user_video_votes(video_id)` | Acelera `ON DELETE CASCADE` ao excluir vídeo e auditorias de votos. |
| **ADD** | `idx_user_tip_votes_tip_id` | `user_tip_votes(tip_id)` | Acelera `ON DELETE CASCADE` ao excluir dica e auditorias de votos. |
| **ADD** | `idx_users_created_at` | `users(created_at DESC)` | Suporta listagem paginada ordenada em `GET /v1/admin/users`. |
| **ADD** | `idx_users_sessions_user_login` | `users_sessions(user_id, login_time DESC)` | Acelera `GET /v1/me/sessions` sem sort em disco. |
| **ADD (Parcial)** | `idx_pin_videos_pin_approved` | `pin_videos(pin_id) WHERE status = 'approved'` | Reduz drasticamente o tamanho do índice lido por `GET /v1/public/pins/:slug`. |

---

## 4. Integridade Transacional, Concorrência, Segurança & Performance em Repositories

1. **`PostgresDatabase.ts` — Proteção contra Crash do Pool:**
   - Registrar `this.pool.on("error", (err) => ...)` no construtor para capturar erros de clientes ociosos sem encerrar o processo Node.js.
   - Definir interface `IAppDatabase extends IDatabaseClient` (com `getDb()`, `queryRows()`, `getPoolStats()`, `withTransaction()`) em `domain/interfaces/` e injetá-la nos 10 repositórios que hoje exigem `PostgresDatabase` concreto, eliminando `database instanceof PostgresDatabase` em `app.ts`.

2. **Eliminação de Corridas (TOCTOU & Lost Update):**
   - **`CommunityRepository.reviewSubmission`**: executar `SELECT ... FROM pin_submissions WHERE id = $1 FOR UPDATE` dentro de `withTransaction`; para `submissionType === "new_pin"`, validar `titlePt` e `categorySlug` **antes** do `UPDATE`; executar `UPDATE pin_submissions SET status = $2, ... WHERE id = $1 AND status = 'pending' RETURNING *` lançando `ConflictError` se 0 linhas afetadas.
   - **Login Atômico (`AuthService` + `UserRepository` + `SessionRepository`)**: unificar criação da linha em `users_sessions` e atualização de `users` (`last_login`, `last_ip`, `ip_history`, `last_session_id`) dentro de uma única transação com lock `SELECT id, ip_history FROM users WHERE id = $1 FOR UPDATE` para impedir *lost update* no JSONB `ip_history`.

3. **LGPD Art. 18 & Ciclo de Vida de Contas/Sessões:**
   - **`UserRepository.deleteUserById`**: usar `this.database.withTransaction(...)` (em vez de `this.database.getDb().transaction(...)`) e preservar integridade transacional na exclusão da conta.
   - **`UserRepository.exportUserData`**: incluir `pin_tips`, `user_video_votes`, `user_tip_votes`, `user_oauth_accounts` e `role_history` no objeto `UserPersonalDataExport`.
   - **`SessionRepository`**: filtrar `expires_at > now` em `listActiveUuidsByUserId(userId, now)` e adicionar `markExpiredSessions(now)` (executado periodicamente no timer de manutenção junto ao pruning de telemetria) para marcar `status = 'expired'` onde `status = 'active' AND expires_at <= now`.

4. **Eliminação de Queries Extras & Over-fetching:**
   - **`PinRepository.findPublishedIdBySlug(slug)`**: lookup indexado único (`SELECT id, slug FROM pins WHERE slug = $1 AND status = 'published' LIMIT 1`) para `CommunityService` (`listPinTips`, `submitVideoGuide`, `submitPinPhoto`, `createPinTip`), eliminando 3 queries sequenciais desperdiçadas (incluindo vídeos e autores).
   - **`PinRepository.findPublishedBySlug(slug)`**: paralelizar queries independentes (`pin_videos` + lookup de autores) com `Promise.all` (ou JOIN direto de autores na query 1).
   - **`RoleRepository.getUserEffectivePermissions(userId)`**: consolidar consulta de `users` + `roles` primário via `LEFT JOIN roles ON users.role_id = roles.id`, rodar em paralelo com `user_roles JOIN roles` e retornar `nearestRoleExpiresAt: number | null`.
   - **`CommunityRepository.createPinTip`**: aceitar `authorUsername` já conhecido em memória (ou `LEFT JOIN` opcional) eliminando `SELECT username FROM users` extra após `INSERT`.
   - **`DatabaseInitializer.ts`**:
     - Evitar ~2.836 dead tuples por deploy no seed de `pins` usando cláusula `DO UPDATE SET ... WHERE (pins.title_pt, pins.title_en, pins.description_pt, pins.how_to_reach_pt, pins.florida_ref_pt, pins.category_id, pins.region_id, pins.x, pins.y, pins.elevation_hint, pins.verified, pins.screenshot_url, pins.game_photo_url, pins.real_photo_url, pins.status) IS DISTINCT FROM (...)`.
     - Proteger remoção de `cheat_codes` (`WHERE slug <> ALL($1::text[])`) atrás de `if (this.options.pruneRemovedSeeds)` para não apagar cheats manualmente cadastrados via admin.
     - Substituir `NOT IN ($1..$2836)` na limpeza de `pins` por `slug <> ALL($1::text[])`.
   - **`AdminOpsRepository.listUsers`**: escapar `%`, `_` e `\` do parâmetro `q` antes do `ilike`, e implementar paginação real (`COUNT(*)` + `LIMIT`/`OFFSET`) em `listUsers`, `listErrorLogs`, `listRoleHistory`, `listAdminPins` e `listSubmissions`.
   - **Novos Métodos CRUD nos Repositories:**
     - `PinRepository`: `listAdminPins`, `createPin`, `updatePin`, `archivePin`, `deletePinHard`.
     - `CheatRepository`: `findBySlug`, `createCheat`, `updateCheat`, `deleteCheat`.
     - `RoleRepository`: `updateRole`, `deleteCustomRole`, `revokeRoleFromUser` (atualizando `user_roles.status = 'revoked'` + `role_history` + rebaixando `users.role_id` se era o cargo primário), `listRoleHistory`.
     - `UserRepository`: `updateUserStatus` (active/suspended/banned), `updateUserPlan`, `getAdminUserDetail`, `getUserPreferences`.
     - `CommunityRepository`: `deleteVideo`, `removeVideoVote`, `updateTip`, `deleteTip`, `removeTipVote`, `cancelPendingSubmission`, `findSubmissionById`.
     - `AdminOpsRepository`: `updateErrorLogStatus(id, status)` (`OPEN | RESOLVED | IGNORED`).

5. **Blindagem de Primeiro Boot `gta6maps_grafana_ro` (`.github/workflows/backend-deploy.yml` & `main-deploy.yml`):**
   - Remover a concessão antecipada antes do container `backend` subir.
   - Executar o bloco idempotente `REVOKE ALL ON public.users FROM gta6maps_grafana_ro; GRANT SELECT (colunas_nao_sensiveis) ON public.users TO gta6maps_grafana_ro;` **imediatamente após** o healthcheck de `gta6maps-backend` confirmar que `DatabaseInitializer` concluiu `schema.sql`.

---

## 5. Modelo Redis 7+ (`gta6maps:*`) & Resiliência

### 5.1 Topologia Canônica de Chaves

| Padrão de Chave | Estrutura | TTL | Produtor / Invalidação |
| :--- | :--- | :---: | :--- |
| `gta6maps:session:<uuid>` | String (JSON) | `86.400s` ou `2.592.000s` | `AuthService` (inclui `roleExpiresAt`, `status`); invalidada em `logout`, `refresh` (novo `jti`), `changePassword`, `deleteAccount`, `revokeRole`, `updateUserStatus`. **Não** limpar em massa no startup (`app.ts`). |
| `gta6maps:pins:published:v5` | String (JSON GeoJSON) | `300s` | `PinService` + L1 cache em memória (`15s`) + *single-flight promise* anti-stampede. Invalidada em mutações de `pins` e aprovações (`decision === "approved"`). |
| `gta6maps:pin:<slug>` | String (JSON) | `300s` | `PinService` / `PinMediaService` / `ModerationService`. Invalidada apenas quando `decision === "approved"` ou edição/exclusão do pino/vídeo/mídia. |
| `gta6maps:catalog:summary:v5` | String (JSON) | `300s` | `PinService`. Reutiliza contagens calculadas sem consultas redundantes; invalidada em aprovações/edições de pinos. |
| `gta6maps:cheats:all:v2` | String (JSON) | `600s` | `CheatService`. Invalidada em `POST/PATCH/DELETE /v1/admin/cheats*` e no `initializeDatabase()`. |
| `gta6maps:user:<id>:checklist` | String (JSON `number[]`) | `86.400s` | `ChecklistService`. Em escritas (`markFound`, `unmarkFound`, `syncChecklist`), invalidar via `del` após commit no PG (ou escrever e invalidar atomicamente) e **deletar obrigatoriamente em `AuthService.deleteAccount`** (removendo a chave fantasma `fast_login`). |
| `gta6maps:geoip:<ip>` | String (JSON) | `86.400s` (positivo) / `300s` (negativo) | `GeoIpResolver`. Armazena `{ countryCode: data.country_code, ... }` + cache negativo curto para falhas externas. |
| `gta6maps:ratelimit:<id>:<scope>` | Integer (Lua `EVALSHA`) | `windowSeconds` | `RedisCacheService.checkRateLimit` via `ioredis.defineCommand`. |
| `gta6maps:idempotency:<scope>:<actor>:<hash>` | String (JSON) | `86.400s` | `IdempotencyService` via `SET ... NX EX 86400`. |

*(Nota: `PublicCatalogService` deixa de fazer round-trip de rede ao Redis para `config`, `enums` e `assets`, servindo direto de RAM via `ConfigRegistry` — eliminando risco de servir dados obsoletos após reload de config e poupando memória Redis para chaves quentes de sessão e mapa.)*

### 5.2 Endurecimento do `RedisCacheService.ts` & `server.ts`
- **Proteção estrita de Namespace:** `deleteByPrefix(prefix)` rejeita/normaliza prefixos que não iniciem com `gta6maps:` (impedindo `SCAN MATCH *`); remover as 3 chamadas sem prefixo em `server.ts:13-17` (já cobertas corretamente em `app.ts:528-535`).
- **Pipeline `UNLINK` Não-Bloqueante:** substituir `pipeline.del(key)` por `pipeline.unlink(...chunk)` em lotes de 100 e somar o retorno numérico real de chaves deletadas.
- **Circuit Breaker com Estado `HALF_OPEN`:**
  - `CLOSED -> OPEN` após 3 falhas reais de rede/timeout (contadas uma única vez — sem duplicar `client.on("error")` + `catch`, e sem contar `JSON.parse` inválido, que apenas executa `del(key)` e retorna `null`).
  - `OPEN -> HALF_OPEN` após cooldown de 15s: permite **1 requisição sonda**; se suceder, fecha o circuito (`CLOSED`); se falhar, reabre por mais 15s (evita *thundering herd* na reconexão).
  - `ensureConnected()`: aguardar evento `"ready"` (com timeout curto de 500ms) quando `status` for `"connecting"` ou `"reconnecting"` em vez de disparar comandos contra `enableOfflineQueue: false`.
  - `setJson`: validar `Number.isInteger(ttlSeconds) && ttlSeconds > 0` antes de chamar `SET ... EX`.
  - **Fallback local em Circuit Open para Auth:** `localFallbackRateLimiter` em memória (com limpeza periódica) ativo exclusivamente para `auth_login` e `auth_register` quando o Redis estiver indisponível, evitando bypass total de força bruta durante queda do Redis.
