# REST API Contracts: Blindagem, Padronização RFC 9457 & Completude CRUD

- **Feature Slug:** `001-platform-hardening-evolution`
- **Status:** `Planned`
- **Owner Skill Chain:** `spec-architect` -> `gta6maps-architecture`, `api-and-interface-design`, `gta6maps-config`
- **Escopo Estrito:** Contratos de padronização, correção de bugs e completude CRUD sobre os recursos existentes — **sem novas features de produto**.

---

## 1. Convenções Globais, RFC 9457, OpenAPI & Idempotência

### 1.1 Envelope de Sucesso (`MessageResponseBuilder`)
```json
{
  "code": "RESOURCE_ACTION",
  "messageKey": "domain.action.success",
  "message": "Texto traduzido em config/locales/<lang>.json",
  "data": {},
  "pagination": {
    "page": 1,
    "pageSize": 50,
    "totalItems": 142,
    "totalPages": 3
  },
  "timestamp": 1764242900000
}
```
- `pagination` é incluído em **todos** os endpoints de listagem paginada (`defaultPageSize = 50`, `maxPageSize = 250`, lidos de `config/app.config.json`).

### 1.2 Erro Canônico RFC 9457 (`application/problem+json`)
```json
{
  "type": "https://gta6maps.com.br/errors/validation-error",
  "title": "Erro de Validação",
  "status": 400,
  "detail": "Detalhe específico traduzido ou do campo",
  "code": "VALIDATION_ERROR",
  "messageKey": "error.validation.detail",
  "instance": "/v1/admin/pins",
  "incidentId": "uuid-v4",
  "timestamp": 1764242900000,
  "invalidParams": [{ "name": "titlePt", "reason": "Mínimo de 3 caracteres." }]
}
```
- **Correções Obrigatórias no Error Pipeline:**
  1. `AppError.toProblemDetails`: quando `detail` customizado é passado para `ValidationError` sem chave customizada e difere do padrão, preservar o detalhe informativo em vez de substituí-lo cegamente por `"error.validation.detail"`.
  2. Erros HTTP do Fastify: mapear `413` para `PAYLOAD_TOO_LARGE` (`error.payload_too_large.*`) e `415` para `UNSUPPORTED_MEDIA_TYPE` (`error.unsupported_media_type.*`), nunca como `VALIDATION_ERROR`.
  3. Helper único `parseOrThrow(schema, input, translator, lang)` para substituir `safeParse` repetidos nos controllers, traduzindo `invalidParams[].reason` via chaves Zod em `config/locales/*.json`.
  4. Corrigir `messageKey` trocados: `updatePinMedia` (`map.pin.media_updated`), `planStreetRoute` (`map.route.planned` vs `map.route.optimized`), `listMySubmissions` (`community.my_submissions.loaded`), `votePinTip` ausente (`community.tip.not_found`).

### 1.3 OpenAPI / Swagger 3.1 (Zod v4 Nativo)
- Criar `backend/src/presentation/http/helpers/openapiSchema.ts` usando `z.toJSONSchema(zodSchema)` (suportado nativamente por `zod@^4.3.6`) para registrar `body`, `params`, `querystring` e `response` (`2xx` + `ProblemDetails` `4xx`/`5xx`) em **100% das rotas** em `/docs`.

### 1.4 Protocolo HTTP, Rate Limit & Idempotency-Key
- **`Accept-Language`:** parser com ordenação por peso `q=` (`pt-BR,en;q=0.8` e `en;q=0.2,pt-BR;q=0.9` resolvidos corretamente).
- **`If-None-Match`:** suportar múltiplos ETags separados por vírgula e wildcard `*` (removendo comparação `===` frágil).
- **`Idempotency-Key` (Header opcional em POSTs de mutação):** `POST /v1/public/auth/register`, `POST /v1/pins/:slug/videos`, `POST /v1/pins/:slug/photos`, `POST /v1/pins/submissions`, `POST /v1/pins/:slug/tips`, `POST /v1/admin/roles`, `POST /v1/admin/pins`, `POST /v1/admin/cheats`:
  - Claim atômico no Redis (`gta6maps:idempotency:<scope>:<actor>:<hash>`, TTL `86400s`, `SET NX`).
  - Mesmo `Idempotency-Key` + hash de payload diferente -> `422 UNPROCESSABLE_ENTITY` (`code: "IDEMPOTENCY_KEY_REUSED"`).
  - Requisição concorrente em progresso -> `409 CONFLICT` (`code: "IDEMPOTENCY_IN_PROGRESS"`).
  - Replay concluído -> retorna status/payload original + header `Idempotency-Replayed: true`.

---

## 2. API Pública (`/v1/public/*`) — Endurecimento & Completude de Leitura

| Rota | Mudança / Contrato |
| :--- | :--- |
| `GET /v1/public/health` | Mantém `200`/`503`; documenta response schemas no Swagger. |
| `GET /v1/public/status`, `/config`, `/enums`, `/assets`, `/translations`, `/translations/:lang` | Validação Zod em `:lang` (`^[a-z]{2}(-[A-Z]{2})?$`), suporte a `If-None-Match` multi-tag, `config`/`enums`/`assets` servidos direto da RAM (`ConfigRegistry`). |
| `POST /v1/public/auth/register` | Valida `preferredLanguage` contra `translator.getAvailableLanguages()`, `platform` contra `enums.config.json`, `Idempotency-Key` opcional, `adultConfirmed: z.literal(true)`. |
| `POST /v1/public/auth/login` | Rate limit duplo: por IP (`appConfig.rateLimits`) **e** por conta (`identifier`), além de dummy `bcryptjs.compare` quando usuário não existe (tempo constante). |
| `GET /v1/public/pins` | `limit` máximo lido de `appConfig.pagination.maxPageSize` (`250`); filtro `q` unificado (multi-token + fuzzy PT-BR via `PinService`). |
| `GET /v1/public/pins/:slug` | Validação Zod em `:slug`; retorna `404` RFC 9457 quando não publicado. |
| `GET /v1/public/catalog/summary` | Mantém contagens por categoria e região sem query duplicada. |
| `GET /v1/public/categories` *(Novo read)* | Lista todas as categorias de `categories.config.json` + contagens ao vivo de pinos publicados (`?group=`). |
| `GET /v1/public/regions` *(Novo read)* | Lista todas as regiões de `regions.config.json` + contagens ao vivo de pinos publicados. |
| `POST /v1/public/routes/optimize` | `maxStops` e limites validados com Zod; usa custo viário quando grafo disponível e teto de iterações 2-opt. |
| `POST /v1/public/routes/plan` | Retorna trecho completo incluindo `startPoint -> orderedStops[0]`, `usedDirectFallback: boolean`, e `messageKey` correto conforme `optimizeOrder`. |
| `GET /v1/public/cheats` | Adiciona paginação opcional (`page`, `pageSize`) preservando retrocompatibilidade da lista em `data.cheats`. |
| `GET /v1/public/cheats/:slug` *(Novo read)* | Detalhe individual de um cheat code por `slug` (`404` se inexistente). |
| `GET /v1/public/users/:username` | Adiciona Zod em `:username` (`^[a-zA-Z0-9._-]{2,32}$`). |
| `GET /v1/public/pins/:slug/tips` | Adiciona Zod em `:slug` + paginação (`page`, `pageSize`). |
| `POST /v1/public/telemetry/events` | Ignora headers `x-geo-*` não confiáveis de cliente direto; lê `cf-ipcountry` / `GeoIpResolver` com `country_code` ISO-2 (`BR`, `US`). |

---

## 3. API Privada (`/v1/*`) — Alinhamento RBAC & Completude CRUD

### 3.1 Alinhamento de Permissões (`config/roles.config.json`)
- **`member`:** adicionar explicitamente `"pins:submit"`, `"videos:submit"`, `"tips:submit"` para espelhar as rotas de comunidade abertas a contas autenticadas.
- **`moderator`:** adicionar `"tips:manage"`.
- **`admin` / `owner`:** manter `["*"]` e documentar explicitamente `"roles:manage"`, `"redis:manage"`, `"pins:publish_direct"`, `"users:manage"`, `"cheats:manage"`.
- Remover `AuthGuard.requireRoles` se não utilizado (ou utilizá-lo formalmente onde cargo exato for requerido).

### 3.2 Conta, Preferências, Sessões & Checklist (`requireAuth`)

| Método & Rota | Permissão | Payload / Comportamento | Status / `messageKey` |
| :--- | :--- | :--- | :--- |
| `GET /v1/me` | `requireAuth` | Inclui `avatarUrl`, `preferredLanguage`, `fastLogin`, `hideFoundPins`, `defaultMapLayer` | `200 auth.me.loaded` |
| `GET /v1/me/preferences` *(Novo)* | `requireAuth` | Retorna `{ preferredLanguage, hideFoundPins, fastLogin, defaultMapLayer, updatedAt }` | `200 preferences.loaded` |
| `PATCH /v1/me/preferences` | `requireAuth` | `{ preferredLanguage?, hideFoundPins?, fastLogin?, defaultMapLayer? }` | `200 user.preferences.updated` |
| `PATCH /v1/me/profile` | `requireAuth` | `{ displayName?, avatarUrl? }` (`avatarUrl` validado por `SafeUrlValidator` com `allowHttp: false`) | `200 user.profile.updated` |
| `PATCH /v1/me/password` | `requireAuth` + RL | `{ currentPassword (min 8), newPassword (min 8) }`; revoga todas as sessões PG + Redis | `200 user.password.updated` |
| `GET /v1/me/export` | `requireAuth` + RL | Exporta todos os dados pessoais incluindo `pinTips`, `videoVotes`, `tipVotes`, `oauthAccounts`, `roleHistory` | `200 user.export.success` |
| `DELETE /v1/me` / `POST /v1/me/delete` | `requireAuth` + RL | Aceita `{ currentPassword }` no body ou header `X-Confirm-Password`; apaga conta + `gta6maps:user:<id>:checklist` + todas sessões | `200 user.account.deleted` |
| `POST /v1/auth/refresh` | `requireAuth` | **Rotaciona `sessionUuid` (`jti`)**, invalida `jti` anterior no Redis, preserva `loginTime` original | `200 auth.refresh.success` |
| `GET /v1/me/sessions` | `requireAuth` | Paginado (`page`, `pageSize`) | `200 auth.sessions.loaded` |
| `DELETE /v1/me/sessions` *(Novo)* | `requireAuth` | Revoga todas as **outras** sessões ativas (mantém sessão atual) | `200 auth.sessions.revoked_others` |
| `DELETE /v1/me/sessions/:id` | `requireAuth` | Zod params `id` positivo | `200 auth.session.revoked` |
| `DELETE /v1/checklist` *(Novo)* | `requireAuth` | Remove todos os pinos marcados pelo usuário autenticado + invalida Redis | `200 checklist.cleared` |

### 3.3 Comunidade & Moderação (`requireAuth` / `moderation:review` / `videos:manage` / `tips:manage`)

| Método & Rota | Permissão | Payload / Comportamento | Status / `messageKey` |
| :--- | :--- | :--- | :--- |
| `POST /v1/pins/:slug/videos` | `pins:submit` / `videos:submit` + RL | Zod `:slug` + `VideoUrlParser` (sem `Infinity`, URL canonizada) | `201 community.video.submitted` |
| `DELETE /v1/videos/:id` *(Novo)* | `videos:manage` ou autor (se `pending`) | Remove guia em vídeo + invalida `pin:<slug>` e `pins:published:v5` | `200 community.video.deleted` |
| `DELETE /v1/videos/:id/vote` *(Novo)* | `requireAuth` | Remove voto útil do usuário em `user_video_votes` e decrementa contador | `200 community.video.unvoted` |
| `POST /v1/pins/:slug/photos` | `pins:submit` + RL | `SafeUrlValidator` com `allowHttp: false` em produção + magic bytes base64 | `201 community.photo.submitted` |
| `POST /v1/pins/submissions` | `pins:submit` + RL | Valida `categorySlug` e `regionSlug`; retorna `Location: /v1/public/pins/:slug` se publicado diretamente | `201 community.pin.submitted` |
| `DELETE /v1/me/submissions/:id` *(Novo)* | `requireAuth` | Cancela submissão do próprio autor se `status === 'pending'` | `200 community.submission.cancelled` |
| `GET /v1/me/submissions` | `requireAuth` | Paginado (`page`, `pageSize`) com `messageKey` correto | `200 community.my_submissions.loaded` |
| `PATCH /v1/tips/:id` *(Novo)* | `requireAuth` | Autor edita texto (`10..400` chars) da própria dica | `200 community.tip.updated` |
| `DELETE /v1/tips/:id` *(Novo)* | `requireAuth` (autor) ou `tips:manage` / `moderation:review` | Remove dica da comunidade | `200 community.tip.deleted` |
| `DELETE /v1/tips/:id/vote` *(Novo)* | `requireAuth` | Desfaz voto útil em dica | `200 community.tip.unvoted` |
| `GET /v1/admin/submissions` | `moderation:review` | Paginado (`page`, `pageSize`, `status`) | `200 moderation.submissions.loaded` |
| `GET /v1/admin/submissions/:id` *(Novo)* | `moderation:review` | Detalhe de submissão específica | `200 moderation.submission.loaded` |
| `POST /v1/admin/submissions/:id/review` | `moderation:review` | Lock `FOR UPDATE` + só limpa Redis quando `decision === "approved"` | `200 moderation.submission.reviewed` |

### 3.4 Administração Completa (`pins:manage`, `roles:manage`, `users:manage`, `cheats:manage`, `admin:ops`, `redis:manage`)

| Método & Rota | Permissão | Payload / Comportamento | Status / `messageKey` |
| :--- | :--- | :--- | :--- |
| `GET /v1/admin/pins` *(Novo)* | `pins:manage` | Paginado (`status?`, `category?`, `region?`, `q?`) | `200 admin.pins.loaded` |
| `POST /v1/admin/pins` *(Novo)* | `pins:manage` | Cria pino completo (`titlePt`, `titleEn?`, `categorySlug`, `regionSlug?`, `x`, `y`, `elevationHint`, `verified`, `status`, fotos) + limpa cache | `201 admin.pin.created` |
| `PATCH /v1/admin/pins/:slug` *(Novo)* | `pins:manage` | Atualiza parcial metadados, coords, categoria, região, `verified`, `status`, fotos + limpa cache | `200 admin.pin.updated` |
| `DELETE /v1/admin/pins/:slug` *(Novo)* | `pins:manage` | Arquiva (`status = 'archived'`) por padrão; `?hard=1` restrito a `owner` | `200 admin.pin.deleted` |
| `PATCH /v1/admin/roles/:id` *(Novo)* | `roles:manage` | Edita `namePt`, `nameEn`, `prefix`, `colorHex`, `weight`, `permissions` (protege peso >= ator e `isSystem` code) | `200 admin.role.updated` |
| `DELETE /v1/admin/roles/:id` *(Novo)* | `roles:manage` | Exclui cargo apenas se `isSystem === false` e 0 usuários vinculados | `200 admin.role.deleted` |
| `DELETE /v1/admin/users/:id/roles/:code` *(Novo)* | `roles:manage` | Revoga cargo do usuário, grava `role_history('revoked')`, invalida sessões Redis | `200 admin.role.revoked` |
| `GET /v1/admin/role-history` *(Novo)* | `roles:manage` | Paginado (`userId?`, `page`, `pageSize`) | `200 admin.role_history.loaded` |
| `GET /v1/admin/users` | `admin:ops` | Paginado (`q?`, `status?`, `plan?`, `page`, `pageSize`), `ilike` escapado | `200 admin.users.loaded` |
| `GET /v1/admin/users/:id` *(Novo)* | `admin:ops` | Detalhe completo do usuário, cargos, sessões recentes e contagens | `200 admin.user.loaded` |
| `PATCH /v1/admin/users/:id/status` *(Novo)* | `users:manage` | `{ status: "active" | "suspended" | "banned", reason? }` + revoga imediatamente todas as sessões PG/Redis | `200 admin.user.status_updated` |
| `PATCH /v1/admin/users/:id/plan` *(Novo)* | `users:manage` | `{ plan: "free" | "vip" | "administration" }` + atualiza sessões | `200 admin.user.plan_updated` |
| `POST /v1/admin/cheats`, `PATCH /v1/admin/cheats/:slug`, `DELETE /v1/admin/cheats/:slug` *(Novos)* | `cheats:manage` | CRUD completo de códigos de trapaça + invalidação `gta6maps:cheats:all:v2` | `201/200 admin.cheat.*` |
| `GET /v1/admin/errors` | `admin:ops` | Paginado (`status?`, `page`, `pageSize`) | `200 admin.errors.loaded` |
| `PATCH /v1/admin/errors/:id/status` *(Novo)* | `admin:ops` | `{ status: "OPEN" | "RESOLVED" | "IGNORED" }` (mantém `/resolve` como alias) | `200 admin.error.status_updated` |
| `GET /v1/admin/redis` | `admin:ops` | Força `pattern` com prefixo `gta6maps:` (rejeita ou prefixa padrões fora do namespace) | `200 admin.redis.loaded` |
| `DELETE /v1/admin/redis/key` | `redis:manage` | Aceita `?key=...` além do body JSON para compatibilidade com proxies | `200 admin.redis.key_deleted` |

---

## 4. Novas Chaves de Tradução (`config/locales/pt-BR.json` & `en-US.json`)

Todas as novas `messageKey` acima (`admin.pin.*`, `admin.role.updated`, `admin.role.deleted`, `admin.role.revoked`, `admin.role_history.loaded`, `admin.user.*`, `admin.cheat.*`, `admin.error.status_updated`, `auth.sessions.revoked_others`, `checklist.cleared`, `community.video.deleted`, `community.video.unvoted`, `community.tip.updated`, `community.tip.deleted`, `community.tip.unvoted`, `community.submission.cancelled`, `community.my_submissions.loaded`, `error.payload_too_large.*`, `error.unsupported_media_type.*`, `error.idempotency.*`, `map.route.planned`) e todas as chaves de UI hoje hardcoded no front-end serão adicionadas em **paridade estrita 1:1** nos dois dicionários JSON.
