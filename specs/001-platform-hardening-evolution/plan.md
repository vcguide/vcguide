# Technical Implementation Plan: Blindagem Arquitetural, Completude Operacional e Evolução do GTA6Maps Brasil

- **Feature Slug:** `001-platform-hardening-evolution`
- **Spec:** `./spec.md`
- **Data Model:** `./data-model.md`
- **REST Contracts:** `./contracts/rest-api-contracts.md`
- **Status:** `Planned`
- **Updated At:** `2026-11-27`

---

## 1. Resumo Arquitetural & Delimitação Estrita de Escopo

Este plano técnico endereça exclusivamente **blindagem de confiabilidade e segurança, refatoração POO/SOLID, completude CRUD sobre os recursos e tabelas já existentes, reconciliação e integridade PostgreSQL/Redis, correção e otimização de algoritmos e estruturas de dados, documentação OpenAPI completa, paridade bilíngue 100% (`PT-BR`/`EN-US`) e cobertura automatizada em CI** — **sem adição de novas features de produto nesta entrega** (itens P3 / US-07 como OAuth Google/Discord, rotas salvas na nuvem, PWA offline, slider comparativo e ranking ficam explicitamente adiados para especificações `002+`).

**Restrições reais de stack e versões no workspace (não violar):**
- **Back-End (`backend/package.json`):** `fastify@^5.2.1`, `drizzle-orm@^0.45.4` (API 0.45.x: `pgTable`, `check`, `foreignKey`, `index().desc()`, `unique()`, sem `defineRelations` v1 RC), `zod@^4.3.6` (`z.toJSONSchema()` nativo para OpenAPI 3.1 sem dependências extras), `ioredis@^6.0.0`, `pg@^8.23.1`, `bcryptjs@^3.0.2`, `vitest@^4.0.15`.
- **Front-End (`frontend/package.json`):** `next@16.4.6`, `react@19.3.0`, `maplibre-gl@^6.19.0`, `@tanstack/react-query@^5.108.2`, `zustand@^5.1.0`, `zod@^4.6.7`, `vitest@^5.1.1`.

---

## 2. Constitution Check Gate (`.specify/memory/constitution.md`)

| Artigo | Regra Verificada | Status | Observações / Evidência |
| :--- | :--- | :---: | :--- |
| **Art. I** | POO/SOLID (`Controller -> Service -> Repository`), DI e isolamento REST | `[x] PASS` | Fatiamento de `AuthService` e `CommunityService`; interfaces completas sem métodos `?`; injeção de `IAppDatabase`, `IPasswordHasher`, `IMessageResponseBuilder`, `*Service`; zero PG/Redis no `frontend/`. |
| **Art. II** | Separação `/v1/public/*` vs `/v1/*`, RFC 9457, Translates 100% JSON, Swagger | `[x] PASS` | `AppError` preserva detalhes e mapeia `413`/`415`; `z.toJSONSchema()` gera schemas `body`/`params`/`querystring`/`response` nas 53+ rotas em `/docs`; `pt-BR.json` e `en-US.json` em paridade 1:1. |
| **Art. III** | PostgreSQL `BIGSERIAL` numérico, `BIGINT` epoch ms, PK/FK estritos | `[x] PASS` | Paridade 100% `schema.sql` ↔ `schema.ts` (10 `CHECK`, 6 índices, 12 `DESC`, 32 `DEFAULT`, FK circular); zero SQL fora de `Repositories`; `pool.on("error")` + `FOR UPDATE` em `reviewSubmission`. |
| **Art. IV** | Redis `gta6maps:*`, TTL, circuit breaker, `SCAN + PIPELINE` | `[x] PASS` | Guarda `gta6maps:` obrigatória em `deleteByPrefix`, `UNLINK` em pipeline, estado `HALF_OPEN`, `JSON.parse` isolado do breaker, `EVALSHA` via `defineCommand`, limpeza correta de `user:<id>:checklist`. |
| **Art. V** | Zero hardcoding (`config/*.config.json` + Zod), SVG/`sharp`, `validate:assets` | `[x] PASS` | `openingHours` movido para `categories.config.json`, `roles` via permissões RBAC, limites/URLs via config/env, `RoadEdgeSchema` aceita `kind`/`type`, `prepare:maplibre` no `prebuild`. |
| **Art. VI** | LGPD Art. 18, consentimento, Grafana `_ro`, GeoIP comercial, `/creditos`/`/dmca` | `[x] PASS` | `exportUserData` inclui todas as 5 tabelas faltantes; `deleteAccount` limpa `checklist` no Redis; `gta6maps_grafana_ro` protegido após init no 1º deploy; `GeoIpResolver` usa `country_code`; `TelemetryClient` sem vazamento de listeners. |
| **Art. VII** | PT-BR padrão + EN-US paridade, MapLibre WebGL2 symbol/DOM safe | `[x] PASS` | Extração de todas as strings hardcoded PT-BR; rótulos de regiões traduzidos no mapa; fix race no `map.on("load")`; migração para `style.sprite` nativo; eliminação do duplo download de 2 MB. |
| **Art. VIII** | Suíte completa (`lint`, `typecheck`, `test`, `build`) + 3 branches | `[x] PASS` | Adição de testes unitários para os 8 services descobertos, integração PG/Redis no CI, Playwright E2E no CI e portão final antes de `git push origin main main:backend main:frontend`. |

---

## 3. Matriz de Skills Acionadas

- **Projeto (`gta6maps-*`):** `gta6maps-architecture`, `gta6maps-config`, `gta6maps-postgres`, `gta6maps-redis`, `gta6maps-maplibre`, `gta6maps-observability`, `spec-kit`
- **Ecossistema:** `api-and-interface-design`, `drizzle-best-practices`, `postgres-best-practices`, `redis-core`, `vercel-react-best-practices`, `vercel-composition-patterns`, `next-bundle-optimizer`, `code-review-and-quality`, `differential-review`, `playwright-best-practices`, `accessibility`, `gh-actions`

---

## 4. Refatoração POO & SOLID (`backend/src/`)

### 4.1 Decomposição Arquitetural (Fim das God Classes e Métodos `?`)

```mermaid
flowchart LR
    subgraph Presentation["Presentation Layer (Controllers Finos)"]
        AC["AuthController"]
        PSC["PrivateSystemController"]
        MC["ModerationController"]
        VGC["VideoGuideController"]
        PMC["PinMediaController"]
        PTC["PinTipController"]
        PPC["PublicProfileController"]
    end

    subgraph Interfaces["Domain Service & Infra Contracts"]
        IAS["IAuthService / ISessionService / IUserAccountService"]
        ICS["IVideoGuideService / IPinMediaService / IPinTipService / IModerationService / IPublicProfileService"]
        IIF["IAppDatabase / ICacheService / IPasswordHasher / IMessageResponseBuilder"]
    end

    subgraph Services["Focused Services (SRP + DIP)"]
        AS["AuthService & SessionService & UserAccountService"]
        CS["VideoGuideService & PinMediaService & PinTipService & ModerationService & PublicProfileService"]
    end

    Presentation --> Interfaces
    Services -.->|implements| Interfaces
    Services --> Repos["Repositories (via IAppDatabase)"]
```

1. **Quebra de God Services & Controllers:**
   - **`AuthService` (773 linhas)** -> fatiar em:
     - `AuthService`: `register`, `login`, `logout`, `refreshSession`, `validateSession`.
     - `SessionService`: `listSessions`, `revokeSession`, `revokeOtherSessions`, `markExpiredSessions`.
     - `UserAccountService`: `getProfile`, `getPreferences`, `updatePreferences`, `updateProfile`, `changePassword`, `exportPersonalData`, `deleteAccount`.
   - **`CommunityService` & `CommunityController`** -> fatiar por agregado de negócio (mantendo registros de rotas compatíveis em `privateRoutes.ts`/`publicRoutes.ts`):
     - `VideoGuideService` + `VideoGuideController` (`submitVideo`, `deleteVideo`, `voteVideo`, `unvoteVideo`)
     - `PinMediaService` (`submitPhoto`, `updatePinMedia`)
     - `PinTipService` + `PinTipController` (`listPinTips`, `createPinTip`, `updatePinTip`, `deletePinTip`, `votePinTip`, `unvotePinTip`)
     - `ModerationService` + `ModerationController` (`submitNewPin`, `listMySubmissions`, `cancelSubmission`, `listSubmissions`, `getSubmission`, `reviewSubmission`)
     - `PublicProfileService` (`getPublicProfile`)
   - **`PublicMapController`**: mover `updatePinMedia` (`PATCH /v1/pins/:slug/media`) para `PinMediaController`/`PinService` privado; delegar slicing de paginação para `PinService.queryPins(...)` e cálculo ETag/304 para um helper HTTP compartilhado (`httpCaching.ts`).
   - **`AuthController` & `TelemetryController`**: extrair detecção de dispositivo/User-Agent para um único `ClientMetadataParser` compartilhado com `TelemetryService`; extrair resolução opcional de usuário no `TelemetryController` para middleware `AuthGuard.optionalAuth`.

2. **Eliminação de Violações DIP, ISP & LSP:**
   - **Modularização de Interfaces (`backend/src/domain/interfaces/`):** dividir `index.ts` (731 linhas) em arquivos coesos (`database.ts`, `cache.ts`, `config.ts`, `repositories.ts`, `services.ts`, `security.ts`), re-exportados por `index.ts` para preservar imports existentes.
   - **Remover todos os métodos opcionais (`?`) das interfaces de repositório:** tornar obrigatórios `updateProfile`, `updatePasswordHash`, `exportUserData`, `deleteUserById` (`IUserRepository`), `listActiveUuidsByUserId`, `revokeAllForUser` (`ISessionRepository`), `updatePinMedia` (`IPinRepository`), `publishDirectPin`, `listUserSubmissions`, `listPinTips`, `createPinTip`, `incrementTipVotes` (`ICommunityRepository`), e `insertApiRequestLogsBatch`, `pruneOldLogs` (`ITelemetryRepository`), eliminando todos os falsos sucessos HTTP 200 *no-op*.
   - **Injeção de Infraestrutura Pura:**
     - Criar `IPasswordHasher` + `BcryptPasswordHasher` (`backend/src/infrastructure/security/BcryptPasswordHasher.ts`).
     - Criar `IAppDatabase` implementado por `PostgresDatabase` (removendo `instanceof PostgresDatabase` em `app.ts:134` e nos 10 repositórios).
     - Criar `IMessageResponseBuilder` injetado nos controllers (eliminando `new MessageResponseBuilder(translator)` em 9/10 controllers).
     - Criar `IRoadRouter` injetado em `PinService` (removendo `new RoadGraphRouter(...)` inline).
     - Mover `extractPgErrorCode` de `SafeUrlValidator.ts:86-96` para `backend/src/infrastructure/database/pgErrors.ts`.
     - Criar `backend/src/config/CacheKeys.ts` como única fonte de construção de chaves `gta6maps:*` (eliminando acoplamento `CommunityService -> PinService`).
   - **Limpeza de `FastifyAppBuilder` (`app.ts`):**
     - Extrair error handler RFC 9457 para `backend/src/presentation/http/errorHandler.ts`.
     - Extrair `tokenVerifier` para `backend/src/infrastructure/http/JwtTokenVerifier.ts`.
     - Mover os ~87 linhas de mocks inline de teste (`app.ts:290-376`) para `backend/src/test-utils/inMemoryRepos.ts` (usado apenas em testes!).

3. **EnvConfig & Hardcoding Backend:**
   - `EnvConfig.ts`: em `NODE_ENV === "production"`, exigir também `DATABASE_URL` e `REDIS_URL` sem fallback para credenciais `*_dev`, e validar `TRUST_PROXY_HOPS` / CIDRs confiáveis (`app.ts:141`).
   - Ler `rateLimits` (auth/community/routes), `pagination.maxPageSize` (`250`), e `platforms` (`enums.config.json`) a partir do `IConfigProvider` em vez de literais nos controllers/services/routes.

---

## 5. Modelagem de Dados, Config & Cache

Detalhamento completo em `./data-model.md`. Resumo das alterações em `config/*.config.json` e `config/locales/*.json`:
- **`config/roles.config.json`:** alinhar permissões explícitas de `member` (`pins:submit`, `videos:submit`, `tips:submit`), `moderator` (`tips:manage`) e `admin`/`owner` (`roles:manage`, `redis:manage`, `pins:publish_direct`, `users:manage`, `cheats:manage`).
- **`config/categories.config.json` + `ConfigSchemas.ts`:** adicionar campo opcional `openingHours?: { labelPt: string; labelEn: string; alwaysOpen?: boolean; keywordsPt?: string[] }` em `CategoriesConfigSchema`, removendo o mapa hardcoded de 26 slugs em `frontend/src/data/openingHours.ts`.
- **`config/app.config.json` + `ConfigSchemas.ts`:** adicionar `rateLimits` específicos para `authLogin`, `authRegister`, `communityVote`, `communityTip`, `routePlan`, e `telemetryIngest`, além de `telemetryRetention` (`analyticsDays: 90`, `apiLogsDays: 30`) e `observability.grafanaUrl` / `canonicalSiteUrl` opcionais (com fallback de env).
- **`ConfigSchemas.ts` (`RoadEdgeSchema`):** aceitar tanto `type` quanto `kind` (mapeando `kind` -> `type`), preservando integralmente as 208 arestas reais de `config/road-network.config.json`.
- **`config/locales/pt-BR.json` & `en-US.json`:** manter paridade 1:1 (0 chaves extras/faltantes) adicionando todas as novas chaves de erro/sucesso e todas as strings hoje hardcoded no front-end.

---

## 6. Contratos de API REST

Detalhamento completo das rotas públicas (`/v1/public/*`), privadas (`/v1/*`), RBAC, paginação, `Idempotency-Key`, RFC 9457 e Swagger OpenAPI 3.1 (via `z.toJSONSchema()`) em `./contracts/rest-api-contracts.md`.

---

## 7. Algoritmos & Estruturas de Dados (Especificação Matemática & Big-O)

1. **Índice Espacial 2D (`backend/src/domain/algorithms/SpatialGridIndex.ts`):**
   - Grade espacial uniforme (`cellSize = 512` unidades no plano `[-16384..16384]`), suporte a `insert(item, bounds)` $O(1)$ e `queryRadius(x, y, r)` / `queryBBox(minX, minY, maxX, maxY)` $O(1 + K_{\text{local}})$.
   - Aplicações:
     - `RoadGraphRouter.snapToRoad`: indexa os bounding boxes das arestas da malha viária; reduz `snapToRoad` de $O(E)$ linear para $O(1)$ amortizado (essencial quando a malha crescer para milhares de vias).
     - `RoadGraphRouter.findNearbyAlongRoute`: substitui o scan $O(C_{\text{bbox}} \cdot P)$ (até ~1,1M projeções) por consulta espacial ao longo dos segmentos da rota com deduplicação por `id` e desempate determinístico por `id` na ordenação.
     - `PinService`: indexa os 2.836+ pinos para consultas `bbox` e seleção dos `maxStops` mais próximos sem ordenar todo o catálogo ($O(N \log N)$ -> $O(K_{\text{local}} \log K_{\text{local}})$ / Min-Heap Top-$K$).

2. **`RoadGraphRouter` (`backend/src/domain/algorithms/RoadGraphRouter.ts`):**
   - **Correção de Schema (`kind` vs `type`):** normalizar `type = edge.type ?? edge.kind ?? "avenue"` para restaurar os 49 trechos `highway`, 90 `avenue`, 35 `street`, 15 `bridge` e 19 `dirt`.
   - **Correção do Primeiro Trecho (`planRoute` `:326-345`):** quando `startPoint` é informado e `stops.length >= 2`, calcular e incluir obrigatoriamente o trecho `startPoint -> orderedStops[0]` em `roadPoints` e `totalRoadDistance`.
   - **TSP Baseado em Custo Viário Real:** para $S \le 60$ paradas, calcular matriz de custo real $D[i][j]$ via buscas A*/Dijkstra no grafo ($V=115, E=208$, executa em $<2\text{ms}$), aplicar Nearest-Neighbor + 2-opt com teto `MAX_2OPT_ITERATIONS = 500` sobre a matriz viária $D$ (evitando rotas absurdas através de baías/ilhas).
   - **Snapping Coerente Sem Descontinuidade:** remover salto abrupto de `DIRECT_SEGMENT_THRESHOLD = 380` comparando custo de desvio `snapStart + graphDist + snapEnd` vs `directDist` para trechos locais/off-road, expor `usedDirectFallback: boolean` no resultado e garantir `minWeightFactor = Math.min(...edgeWeights)` sem clamp arbitrário em `0.1` que quebre admissibilidade do A*.

3. **Projeção Planar Unificada (`CoordinateUtils.ts` ↔ `planarProjection.ts`):**
   - Padronizar invariantes entre backend e frontend: guarda explícita `Number.isFinite(...)` e `spanX > 0 && spanY > 0` (`RangeError` ou fallback seguro); precisão consistente `.toFixed(2)` na conversão inversa; parâmetro explícito de orientação Y (`flipY?: boolean`, padrão derivado com regra documentada sem depender só de `minY < 0`); e clamp consistente `[-89.9, 89.9]` na borda de projeção.

4. **Validação Segura de URLs, Vídeos & GeoIP:**
   - **`SafeUrlValidator.ts`:** usar `node:net` (`isIP`) + parser explícito de IPv4/IPv6 CIDR bloqueando IPv4-mapped IPv6 (`::ffff:127.0.0.1`, `::ffff:169.254.169.254`), `::/128`, `::1/128`, `fe80::/10` completo (`fe80`–`febf`), `fc00::/7`, `ff00::/8`, NAT64 `64:ff9b::/96`, `localhost.` / `*.localhost`, `198.18.0.0/15`, `224.0.0.0/4`, `240.0.0.0/4`, nomes single-label internos (ex.: `gta6maps-redis`), credenciais `user:pass@` em URLs, e `%2e%2e` em caminhos relativos; validar *magic bytes* reais de imagens base64 (`PNG`, `JPEG`, `WEBP`, `GIF`) e desabilitar `allowHttp` por padrão em produção.
   - **`VideoUrlParser.ts`:** adicionar âncoras de fim `(?:$|[/?#])` nas regexes de ID, exigir `Number.isFinite(explicitStartSeconds) && explicitStartSeconds >= 0 && explicitStartSeconds <= 86400`, ancorar parser `h/m/s` (`^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$`) e canonicalizar `originalUrl` para `https://` sem `userinfo`.
   - **`GeoIpResolver.ts`:** corrigir `data.country_code` (ISO-2, ex. `"BR"`, fallback para header válido apenas 2 letras), validar IP com `net.isIP`, normalizar `::ffff:` case-insensitive (`/^::ffff:/i`) e gravar cache negativo curto (`300s`).

5. **Busca Unificada, Índice Pré-Normalizado & Fix do Decay:**
   - **`searchRecommender.ts`:** corrigir ressurreição do decaimento exponencial em `recordAffinityInteraction` (`count: computeDecayScore(prev, now) + 1`), pré-normalizar strings (`NFD` + strip acentos) uma única vez por atualização do catálogo, adicionar desempate determinístico na ordenação e garantir execução de `useMemo` em `CommandPalette` **somente quando `open === true`**.
   - **Correspondência Unificada + Fuzzy Leve:** compartilhar função pura de tokenização multi-palavra (`"vice bar"`) + distância Damerau-Levenshtein limitada ($\le 1$ edição para tokens $\ge 4$ chars) entre `PinService`, `MapWorkspace` (usando `useDebouncedValue(searchQuery, 150)`) e `CommandPalette`.

6. **Checklist Delta Sync:**
   - Em `ChecklistService.syncChecklist`: pular `findExistingPinIds` quando `strategy === "cloud_only"`; em `merge`, enviar ao `mergeFoundPins` apenas o delta `validLocalIds.filter(id => !cloudSet.has(id))`.

---

## 8. Arquitetura Front-End, MapLibre v6 & Infra/CI (`frontend/` & `infra/`)

### 8.1 Performance, MapLibre v6 & Bugs de Cliente
1. **Eliminação do Duplo Download de ~2 MB na Home:**
   - Em `frontend/src/app/page.tsx` + `MapWorkspace.tsx`: remover `initialDataUpdatedAt: 0` que força refetch imediato dos 2.836 pinos após SSR; definir `staleTime: 5 * 60 * 1000` (5 min, alinhado ao TTL do Redis) e hidratar via ETag/versão ou carregamento único otimizado.
2. **Correção do Ciclo de Vida do `LeonidaMap.tsx`:**
   - Sincronizar `selectedPinSlug`, `routeLineCoordinates`, `routeStops` e `customNotes` dentro do handler `map.on("load")` (`:229-259`) para que links compartilhados (`/?route=1,2,3`, `/?pin=...`) renderizem no boot inicial.
   - Adicionar guarda `if (destroyed) return;` após `await src.getClusterExpansionZoom(...)` (`:261-274`).
   - Migrar registro de ícones do sprite atlas (`AssetRegistry.registerMapBadgeImages`) para `style.sprite` nativo do MapLibre v6 (fetch em WebWorker + upload único para GPU, eliminando 101 `ctx.getImageData` síncronos na main thread — mantendo fallback seguro apenas se o sprite nativo falhar).
   - Substituir `el.innerHTML` (`:771`) por criação explícita de nós DOM e re-rasterizar rótulos de regiões no idioma ativo (`namePt` / `nameEn`) quando `language` mudar.
3. **Resiliência de Rede, Memória & Clientes POO:**
   - `HttpClient.ts`: adicionar `AbortSignal.timeout(15_000)` (configurável por chamada) e handler global `onUnauthorized` (`401`) eliminando código duplicado em 4 componentes e omissão em `MapWorkspace.tsx`.
   - `clients.ts`: substituir `new AuthApiService()`, `new MapApiService()` e `new HttpClient()` espalhados (`MapSidebar.tsx`, `locais/[slug]/page.tsx`, `TelemetryClient.ts`, `TranslationContext.tsx`) pelas instâncias injetadas/exportadas em `clients.ts` + `PublicApiService.getTranslations(lang)`.
   - `GtaTopBar.tsx` / `MapWorkspace.tsx`: consultar `/v1/me` via TanStack Query (`useQuery(["me", token])`) com deduplicação em vez de disparar requisição a cada troca de rota.
   - `TelemetryClient.ts`: manter referência estável dos listeners `pagehide`/`visibilitychange`/`error` (ou registrá-los uma única vez com guard de consentimento interno), eliminando duplicação de eventos após revogar e reaceitar cookies.
   - `layout.tsx` & `admin/layout.tsx`: mover leituras de `LocalConfigLoader` para dentro de `generateMetadata()` / `RootLayout()` (preservando hot-reload de JSON via `mtimeMs`), e criar `frontend/src/app/admin/layout.tsx` com `robots: { index: false, follow: false }`.

### 8.2 i18n 100%, Zero-Hardcoding & Completude de UI Existente
- Extrair todas as strings PT-BR hardcoded em `MapSidebar.tsx`, `RoutePlannerDrawer.tsx`, `useRouteController.ts`, `LeonidaMap.tsx`, `AuthModal.tsx`, `GtaTopBar.tsx`, `MapControls.tsx`, `CookieConsentBanner.tsx`, `CommandPalette.tsx`, `MapWorkspace.tsx` e `admin/page.tsx` para `config/locales/{pt-BR,en-US}.json` via `t(...)`.
- Remover hardcoding de cargos (`admin/page.tsx:35-45`, `GtaTopBar.tsx:23`, `MapWorkspace.tsx:112`): derivar checagens de `user.permissions` (`admin:ops`, `moderation:review`, `pins:manage`, `roles:manage`, `users:manage`) e carregar opções de cargos dinamicamente via `GET /v1/admin/roles` (incluindo `vip`).
- Remover `openingHours.ts` hardcoded lendo de `categoriesConfig`; ler cores de `leonidaStyle.ts` de `themeConfig`; mover URL do Grafana e URL canônica do site para env/config; conectar `replace_cloud` e botões de `exportBackup` / `importBackup` (já implementados em `useMapStore.ts`) na UI existente sem alterar o escopo do produto; limpar props mortas (`onOpenSyncDialog`, `onLogout` em `MapSidebar.tsx`).

### 8.3 Segurança HTTP, Nginx, Docker & CI/CD
- `infra/nginx/default.conf`: adicionar `Content-Security-Policy` e `Strict-Transport-Security` (HSTS), além de proteger `/docs` e Grafana conforme variável/allowlist de ambiente.
- `frontend/package.json`: adicionar `prepare:maplibre` ao hook `prebuild` / `postinstall`; fixar `@playwright/test` e `sharp` nas `devDependencies`.
- `.github/workflows/backend-ci.yml` & `frontend-ci.yml`:
  - Adicionar `services: postgres (16-alpine) + redis (7-alpine)` no `backend-ci.yml` para rodar testes de integração reais (schema, FKs, transações, Lua rate limit, `pg_trgm`).
  - Executar suíte Playwright E2E no `frontend-ci.yml` e corrigir ordem do grant `gta6maps_grafana_ro` nos workflows de deploy.
  - Endurecer deploy SSH (`known_hosts` verificado via secret) e rotação de segredos iniciais no `.env` de produção.

---

## 9. Estratégia de Execução em 5 Ondas (Waves)

| Onda | Foco Principal | Entregáveis-Chave |
| :---: | :--- | :--- |
| **Wave 1 (P0 Crítico)** | Estabilidade, Segurança & Bugs Confirmados | `pool.on("error")`, `reviewSubmission FOR UPDATE`, `grafana_ro` pós-init, `server.ts`/Redis prefix/breaker/LGPD `checklist` delete, `RoadEdgeSchema` (`kind`) + `planRoute` 1º trecho, `GeoIpResolver` `country_code`, `SafeUrlValidator` SSRF + `VideoUrlParser`, `AppError` RFC 9457, `LeonidaMap` load race + `TelemetryClient` listener leak + Home duplo download. |
| **Wave 2 (Banco & Cache)** | Paridade Schema & Performance SQL/Redis | Paridade 100% `schema.sql` ↔ `schema.ts` (10 CHECK, 6 índices, 12 DESC, 32 defaults, FK circular), índices de FK + drop redundante, `findPublishedIdBySlug`, `RoleRepository` join, `DatabaseInitializer` `IS DISTINCT FROM`, `exportUserData` completo, `markExpiredSessions`, L1 + single-flight `pins:published:v5`. |
| **Wave 3 (POO & SOLID)** | Refatoração de Camadas & Interfaces | Fatiamento de `AuthService` e `CommunityService`, interfaces completas sem `?`, `IAppDatabase`, `IPasswordHasher`, `IMessageResponseBuilder`, limpeza de `app.ts` (mocks em `test-utils/`), `pgErrors.ts`, `CacheKeys.ts`, higiene de `clients.ts` e `HttpClient` com timeout + 401 centralizado. |
| **Wave 4 (CRUD, REST & Algoritmos)** | Completude CRUD, Swagger & Estruturas de Dados | Endpoints faltantes (admin `pins`/`roles`/`users`/`cheats`/`errors`, delete/edit `tips` & `videos`, `DELETE /vote`, `GET/PATCH preferences`, `DELETE /me/sessions`, `DELETE /checklist`), OpenAPI 3.1 via `z.toJSONSchema()`, paginação, `Idempotency-Key`, `SpatialGridIndex`, TSP viário, busca unificada + fuzzy + fix do decay no `searchRecommender`. |
| **Wave 5 (i18n, Infra & QA)** | Zero-Hardcoding 100%, Infra & Testes Completos | Extração completa PT-BR/EN-US + paridade 1:1, `openingHours`/`roles`/cores/URLs em JSON/env, Nginx CSP/HSTS, `style.sprite` nativo, testes unitários dos 8 services descobertos + controllers/hooks + integração PG/Redis + Playwright E2E no CI, verificação final Artigo VIII. |

---

## 10. Plano de Verificação & Rollback

### 10.1 Suítes de Testes a Criar / Atualizar
- **Back-End Unit & Algorithms:** atualizar `RoadGraphRouter.test.ts`, `SafeUrlValidator.test.ts`, `VideoUrlParser.test.ts`, `CoordinateUtils.test.ts`, `RedisCacheService.test.ts`, `AuthService.test.ts`, `ChecklistService.test.ts`, `RoleService.test.ts`, `app.test.ts`; criar `SpatialGridIndex.test.ts`, `PinService.test.ts`, `ModerationService.test.ts`, `PinTipService.test.ts`, `VideoGuideService.test.ts`, `AdminOpsService.test.ts`, `TelemetryService.test.ts`, `GeoIpResolver.test.ts`, `CheatService.test.ts`, `PublicCatalogService.test.ts`, `HealthService.test.ts`.
- **Back-End Integration (CI Postgres 16 + Redis 7):** `Repositories.integration.test.ts` (PK/FK cascades, `FOR UPDATE` concorrência, `exportUserData`, Lua rate limit, `Idempotency-Key`, paridade `schema.sql` vs `schema.ts`).
- **Front-End Unit & E2E:** atualizar `planarProjection.test.ts`, `searchRecommender.test.ts`, `HttpClient.test.ts`, `TelemetryClient.test.ts`, `ErrorMapper.test.ts`, `useMapStore.test.ts`; criar `useAuthStore.test.ts`, `useChecklistController.test.ts`, `useRouteController.test.ts`; expandir `frontend/e2e/smoke.spec.ts` com fluxos de mapa, clique em pino, checklist, rota viária, troca de idioma `PT-BR`/`EN-US`, login/logout, painel admin e auditoria `axe-core` (Desktop + Mobile).

### 10.2 Portões Obrigatórios (Artigo VIII — após a última edição)
- **Back-End:** `npm --prefix backend run lint && npm --prefix backend run typecheck && npm --prefix backend test && npm --prefix backend run build`
- **Front-End:** `npm --prefix frontend run validate:assets && npm --prefix frontend run lint && npm --prefix frontend run typecheck && npm --prefix frontend test && npm --prefix frontend run build`
- **Paridade JSON & Config:** validação Zod de `config/*.config.json` + paridade estrita de chaves entre `config/locales/pt-BR.json` e `config/locales/en-US.json`.

### 10.3 Estratégia de Rollback Seguro
- Cada Wave será entregue em commits atômicos e independentes na `main` (e testada antes de sincronizar `backend` e `frontend`).
- Alterações em `schema.sql` são 100% aditivas e idempotentes (`CREATE INDEX IF NOT EXISTS`, `DROP INDEX IF EXISTS` apenas no redundante `idx_user_checklists_user_id`), sem exclusão ou renomeação destrutiva de colunas em produção.
- Endpoints existentes (`/v1/public/*` e `/v1/*`) preservam compatibilidade retroativa de caminho e payload durante toda a refatoração interna, permitindo reverter qualquer onda sem downtime.
