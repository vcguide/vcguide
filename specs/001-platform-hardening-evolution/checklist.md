# Quality, Security & Constitution Checklist: Blindagem Arquitetural, Completude Operacional e Evolução do GTA6Maps Brasil

- **Feature Slug:** `001-platform-hardening-evolution`
- **Spec:** `./spec.md` | **Plan:** `./plan.md` | **Data Model:** `./data-model.md` | **Contracts:** `./contracts/rest-api-contracts.md` | **Tasks:** `./tasks.md`
- **Owner Skill Chain:** `spec-auditor` -> `code-review-and-quality`, `differential-review`, `web-design-guidelines`, `core-web-vitals`, `accessibility`, `seo`
- **Escopo Estrito:** Verificação exclusiva da blindagem, refatoração POO/SOLID, completude CRUD/API REST, integridade PostgreSQL/Redis, algoritmos, i18n, Zero-Hardcoding e QA sobre o que já existe (`US-07` / `RF-14` adiados para specs `002+`).

> **Critério de Reprovação Automática (`spec-auditor`):** Qualquer resposta `"NÃO"` abaixo com severidade `CRITICAL` ou `HIGH` bloqueia a conclusão da feature até correção verificada.

---

## 1. Arquitetura POO, SOLID & Isolamento (`T021`–`T029`)
- [x] Isolamento estrito `Controller -> Service -> Repository -> Domain/Algorithms -> Infrastructure` mantido em todo o `backend/src/`, com zero imports ou queries SQL/Drizzle em `Controllers`, `Services`, `Domain` ou `frontend/`.
- [x] `AuthService` decomposto em `AuthService`, `SessionService` e `UserAccountService`, e `CommunityService` / `CommunityController` decompostos em `VideoGuideService`, `PinMediaService`, `PinTipService`, `ModerationService` e `PublicProfileService` (`T024`, `T025`, `T026`).
- [x] Zero métodos opcionais (`?`) em `IUserRepository`, `ISessionRepository`, `IPinRepository`, `ICommunityRepository` e `ITelemetryRepository`, garantindo eliminação de falsos sucessos HTTP 200 *no-op* (`T021`).
- [x] 10/10 controllers injetam interfaces `*Service` + `IMessageResponseBuilder` (zero `new MessageResponseBuilder(...)` direto); 10/10 repositórios PostgreSQL injetam `IAppDatabase` no lugar da classe concreta `PostgresDatabase` (`T021`, `T023`, `T026`).
- [x] Zero `instanceof PostgresDatabase` ou `instanceof RedisCacheService` em `backend/src/app.ts`; mocks inline de teste movidos integralmente para `backend/src/test-utils/inMemoryRepos.ts` (`T027`).
- [x] `extractPgErrorCode` movido de `SafeUrlValidator.ts` para `backend/src/infrastructure/database/pgErrors.ts`; `CacheKeys` centralizado em `backend/src/config/CacheKeys.ts`; `IPasswordHasher` (`BcryptPasswordHasher`) injetado via construtor (`T022`).
- [x] Front-end consome exclusivamente via classes POO em `frontend/src/services/api/clients.ts` (zero `new AuthApiService`, `new MapApiService` ou `new HttpClient` avulsos); `HttpClient` aplica `AbortSignal.timeout(15_000)` + callback `onUnauthorized` (`401`) centralizado; `/v1/me` deduplicado via TanStack Query (`T028`, `T029`).

## 2. API REST (Pública vs Privada), CRUD Completo, RFC 9457, OpenAPI & Idempotência (`T008`, `T030`–`T034`, `T039`–`T040`)
- [x] Separação `/v1/public/*` vs `/v1/*` respeitada; todas as rotas privadas protegidas por `AuthGuard` e permissões RBAC alinhadas com `config/roles.config.json` (`pins:submit`, `videos:submit`, `tips:submit`, `tips:manage`, `users:manage`, `cheats:manage`, `roles:manage`, `redis:manage`) (`T030`, `T033`).
- [x] Leituras públicas faltantes operacionais (`GET /v1/public/categories`, `GET /v1/public/regions`, `GET /v1/public/cheats/:slug`) e endpoints CRUD privados completos ativos (`GET/PATCH /v1/me/preferences`, `PATCH /v1/me/profile` com `avatarUrl`, `DELETE /v1/me/sessions`, `POST /v1/me/delete`, `DELETE /v1/checklist`, `DELETE /v1/videos/:id`, `DELETE /v1/videos/:id/vote`, `PATCH/DELETE /v1/tips/:id`, `DELETE /v1/tips/:id/vote`, `DELETE /v1/me/submissions/:id`, `GET /v1/admin/submissions/:id`) (`T032`, `T033`).
- [x] CRUD administrativo completo operacional: `GET/POST/PATCH/DELETE /v1/admin/pins*`, `PATCH/DELETE /v1/admin/roles/:id`, `DELETE /v1/admin/users/:id/roles/:code`, `GET /v1/admin/role-history`, `GET /v1/admin/users/:id`, `PATCH /v1/admin/users/:id/{status,plan}`, `POST/PATCH/DELETE /v1/admin/cheats*` e `PATCH /v1/admin/errors/:id/status` (`T033`).
- [x] Erros seguem RFC 9457 (`application/problem+json`) com `incidentId` e `messageKey`: `ValidationError` preserva `detail` customizado + `invalidParams[]` traduzidos via `parseOrThrow`; erros `413`/`415` usam códigos próprios (nunca `VALIDATION_ERROR`); `messageKey` corrigidos em `updatePinMedia`, `planStreetRoute`, `listMySubmissions` e `votePinTip`; `Location` correto em `publishDirectPin` (`T008`, `T032`, `T033`).
- [x] Swagger `/docs` documenta 100% das rotas públicas e privadas com schemas `body`, `params`, `querystring` e `response` gerados via Zod v4 `z.toJSONSchema()` (`T031`–`T033`).
- [x] Paginação padrão (`defaultPageSize: 50`, `maxPageSize: 250` de `config/app.config.json`) aplicada às listagens; `Accept-Language` ordenado por peso `q=`; `If-None-Match` suporta lista multi-ETag e `*`; `Idempotency-Key` atômico em `POST`s críticos (`422` payload diferente, `409` em andamento, `Idempotency-Replayed: true`) (`T022`, `T031`–`T034`).

## 3. Banco de Dados PostgreSQL 16+ — PK/FK, Paridade `schema.sql` ↔ `schema.ts` & Transações (`T001`–`T002`, `T013`–`T019`)
- [x] `PostgresDatabase` registra `this.pool.on("error", ...)` no construtor impedindo crash do processo Node em queda de conexão ociosa (`T001`).
- [x] Paridade 100% verificada entre `schema.sql` e `schema.ts` (`drizzle-orm@^0.45.4`): 10 `CHECK` constraints, 6 índices ausentes (incluindo GIN `gin_trgm_ops`), 12 `.desc()`, 32 expressões `DEFAULT`, FK circular `fk_users_last_session` e `unique()` em `user_video_votes` e `user_tip_votes` (`T013`).
- [x] Todas as tabelas preservam IDs `BIGSERIAL` (exceção 1:1 `users_preferences.user_id`), timestamps `BIGINT` epoch ms (`Date.now()`) e `ON DELETE CASCADE | RESTRICT | SET NULL` explícitos (`T013`).
- [x] Higiene de índices aplicada: `idx_user_checklists_user_id` removido; adicionados `idx_user_checklists_pin_id`, `idx_pin_submissions_target_pin_id`, `idx_user_video_votes_video_id`, `idx_user_tip_votes_tip_id`, `idx_users_created_at`, `idx_users_sessions_user_login` e parcial `idx_pin_videos_pin_approved` (`T014`).
- [x] `reviewSubmission` usa `SELECT ... FOR UPDATE`, valida payload antes do `UPDATE` e exige `AND status = 'pending'`; login + `ip_history` executam em transação única com `FOR UPDATE`; `deleteUserById` usa `withTransaction`; `DatabaseInitializer` usa `WHERE (...) IS DISTINCT FROM (...)`, protege pruning de cheats atrás de `pruneRemovedSeeds` e usa `slug <> ALL($1::text[])` (`T002`, `T015`, `T016`).
- [x] `AdminOpsRepository.listUsers` escapa `%`, `_`, `\` no `ilike`; `PinRepository.findPublishedIdBySlug` elimina query tripla desperdiçada; `RoleRepository.getUserEffectivePermissions` consolida `LEFT JOIN` + retorna `nearestRoleExpiresAt`; `SessionRepository.markExpiredSessions` marca sessões vencidas como `'expired'` (`T016`–`T019`).

## 4. Redis 7+ (`gta6maps:*`) & Cache (`T004`, `T009`, `T020`, `T033`)
- [x] Zero `KEYS *` em todo o código; `deleteByPrefix` exige prefixo `gta6maps:` e executa `SCAN` + `pipeline.unlink(...)` em lotes; chamadas mortas sem prefixo removidas de `server.ts:13-17`; `GET /v1/admin/redis` restrito ao namespace `gta6maps:*` (`T004`, `T033`).
- [x] `RedisCacheService`: `JSON.parse` isolado de `recordFailure()` (chave corrompida é removida sem abrir o circuit breaker); `ttlSeconds` validado (`> 0` inteiro); contagem única de falhas; estado `HALF_OPEN` após cooldown; `ensureConnected()` aguarda `"ready"` em reconexão; `RATE_LIMIT_LUA` via `defineCommand` (`EVALSHA`) + `localFallbackRateLimiter` em memória para auth (`T004`).
- [x] `app.ts` não invalida `gta6maps:session:*` no startup; `AuthService.deleteAccount` remove `gta6maps:user:<id>:checklist` (sem chave fantasma `fast_login`); submissões `rejected` não invalidam cache de pinos; `PublicCatalogService` serve direto da RAM; `pins:published:v5` protegido por L1 (15s) + *single-flight coalescing* (`T009`, `T020`, `T025`).

## 5. Algoritmos, Estruturas de Dados & Segurança de Entradas (`T005`–`T007`, `T035`–`T038`)
- [x] `RoadEdgeSchema` aceita `kind` e `type` preservando as 208 arestas reais (`highway`, `avenue`, `street`, `bridge`, `dirt`); `RoadGraphRouter.planRoute` inclui o trecho inicial `startPoint -> orderedStops[0]` quando `stops.length >= 2` (`T005`).
- [x] `SpatialGridIndex` (`cellSize = 512`) integrado em `snapToRoad`, `findNearbyAlongRoute`, `PinService` (bbox/nearest-$K$) e detecção de duplicidade espacial em novas submissões de pinos (`T035`, `T036`).
- [x] TSP usa matriz de custo viário real com teto `MAX_2OPT_ITERATIONS = 500`; comparação `directDist` vs `snapDetour` sem descontinuidade em `380`, `usedDirectFallback: boolean`, tie-breaker por `id` e `minWeightFactor` admissível (`T036`).
- [x] `CoordinateUtils` e `planarProjection` possuem invariantes alinhados (`Number.isFinite`, `span > 0`, `.toFixed(2)`, orientação Y explícita e clamp `[-89.9, 89.9]`) (`T037`).
- [x] `SafeUrlValidator` bloqueia todos os bypasses SSRF (`::ffff:127.0.0.1`, `::ffff:169.254.169.254`, `::`, `fe80::/10`, `fc00::/7`, `ff00::/8`, `64:ff9b::/96`, `localhost.`, `*.localhost`, `198.18/15`, `224/4`, `240/4`, single-label hosts, `user:pass@`, `%2e%2e`), valida *magic bytes* de base64 e bloqueia `http://` por padrão em produção; `VideoUrlParser` usa âncoras, `Number.isFinite` e canonicaliza `https://`; `GeoIpResolver` lê `data.country_code` (ISO-2) com `net.isIP` e cache negativo (`T006`, `T007`).
- [x] `searchRecommender` corrige ressurreição do decay (`computeDecayScore(prev, now) + 1`), pré-normaliza índice de pinos, aplica busca unificada multi-token + Damerau-Levenshtein limitado ($\le 1$ edição para tokens $\ge 4$ chars), usa `useDebouncedValue(150)` na sidebar e não executa `useMemo` em `CommandPalette` quando fechado (`T038`).

## 6. Front-End, MapLibre GL JS v6, Config JSON & i18n 100% (`T010`–`T012`, `T040`–`T043`)
- [x] Home não baixa os 2.836 pinos (~2 MB) duas vezes no carregamento inicial (`initialDataUpdatedAt: 0` removido) (`T010`).
- [x] `LeonidaMap.tsx` sincroniza `selectedPinSlug`, `routeLineCoordinates`, `routeStops` e `customNotes` no `map.on("load")`, verifica `destroyed` no cluster click, não usa `el.innerHTML`, migra ícones para `style.sprite` nativo (sem 101 `getImageData` na main thread) e atualiza rótulos de regiões no idioma ativo (`PT-BR`/`EN-US`) (`T011`, `T042`).
- [x] Zero hardcoding: `openingHours` movido para `config/categories.config.json`; cores de `leonidaStyle.ts` lidas de `config/theme.config.json`; permissões RBAC + `GET /v1/admin/roles` (incluindo `vip`) usadas em `admin/page.tsx` e `GtaTopBar.tsx`; URLs via env/config; `layout.tsx` lê config na renderização (hot-reload); `admin/layout.tsx` declara `robots: { index: false, follow: false }` (`T041`).
- [x] UI existente conectada para `replace_cloud` e backup JSON local (`exportBackup`/`importBackup`), edição/exclusão de dicas, desfazimento de votos, encerramento de outras sessões e gestão admin paginada (`T040`).
- [x] Paridade de 100% de chaves entre `config/locales/pt-BR.json` e `config/locales/en-US.json`; zero textos visíveis hardcoded em PT-BR quebrando o modo `EN-US` (`T043`).

## 7. Segurança, LGPD, Observabilidade & Infraestrutura (`T003`, `T009`, `T012`, `T016`, `T044`)
- [x] Login protegido por rate limit duplo (`ip` + `identifier`) e dummy `bcryptjs.compare`; `refreshSession` rotaciona `jti` preservando `loginTime`; `validateSession` invalida imediatamente usuário suspenso/banido ou cargo expirado; `EnvConfig` exige `DATABASE_URL`/`REDIS_URL`/`TRUST_PROXY` válidos em produção (`T009`).
- [x] LGPD Art. 18: `exportUserData` inclui `pin_tips`, `user_video_votes`, `user_tip_votes`, `user_oauth_accounts` e `role_history`; `deleteAccount` apaga `checklist` no Redis; `TelemetryClient` não duplica listeners após revogar/reaceitar consentimento; headers `x-geo-*` não confiáveis ignorados (`T007`, `T009`, `T012`, `T016`).
- [x] `gta6maps_grafana_ro` recebe `REVOKE ALL` / `GRANT SELECT` por colunas sobre `public.users` **após** o healthcheck do `backend` confirmar criação do schema (0 janela de exposição de `password_hash` no 1º deploy) (`T003`).
- [x] `infra/nginx/default.conf` inclui `Content-Security-Policy` e `Strict-Transport-Security` (HSTS); `prepare:maplibre` ligado no `prebuild`/`postinstall` de `frontend/package.json`; `@playwright/test` e `sharp` fixados em `devDependencies` (`T044`).

## 8. Portões Finais Obrigatórios — Artigo VIII (`T045`–`T050`)
- [x] Testes unitários criados para os 8+ serviços antes descobertos e hooks/stores do front-end (`T045`, `T047`).
- [x] Testes reais de integração PostgreSQL 16 + Redis 7 executando com sucesso no `backend-ci.yml`; suíte Playwright E2E (Desktop + Mobile + `@axe-core/playwright`) executando no `frontend-ci.yml` (`T046`, `T047`).
- [x] `npm --prefix backend run lint && npm --prefix backend run typecheck && npm --prefix backend test && npm --prefix backend run build` — OK após última edição (`T049`).
- [x] `npm --prefix frontend run validate:assets && npm --prefix frontend run lint && npm --prefix frontend run typecheck && npm --prefix frontend test && npm --prefix frontend run build` — OK após última edição (`T049`).
- [x] Paridade JSON (`pt-BR.json` vs `en-US.json`) validada com 0 diferenças e revisão final do `spec-auditor` aprovada sem achados `CRITICAL`/`HIGH` (`T048`, `T049`).
- [x] Commits limpos na `main` e 3 branches sincronizadas (`git push origin main main:backend main:frontend`) (`T050`).
