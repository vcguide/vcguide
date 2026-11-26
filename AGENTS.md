# GTA6Maps Brasil — Diretrizes Mestras de Engenharia & Arquitetura

Projeto brasileiro de mapa interativo para **GTA 6 (Leonida & Vice City)** construído com arquitetura **desacoplada Front-End (`frontend/`) + Back-End REST (`backend/`) + Configuração JSON (`config/`)**, pronto para Web e futuros apps nativos.

> **Prompt de Onboarding para IAs:** Ao iniciar qualquer nova sessão, leia [docs/AI_BOOTSTRAP_PROMPT.md](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/docs/AI_BOOTSTRAP_PROMPT.md) e [docs/IMPLEMENTATION_PLAN.md](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/docs/IMPLEMENTATION_PLAN.md).

---

## Requisitos Arquiteturais Inegociáveis

1. **POO & SOLID**: separação estrita `Controller -> Service -> Repository -> Domain/Algorithms -> Infrastructure` e Injeção de Dependência via interfaces.
2. **API REST (Pública vs Privada) & Framework Errors/Messages/Translates**:
   - **API Pública (`/v1/public/*`)**: `health`, `status`, `config`, `enums`, `assets`, `translations`, `auth/register`, `auth/login`, `pins`, `pins/:slug`, `catalog/summary`.
   - **API Privada (`/v1/*`)**: protegida por `AuthGuard` (`@fastify/jwt` + sessão Redis/PG + RBAC), incluindo `/v1/me`, `/v1/checklist/*`, `/v1/pins/:slug/media` e `/v1/admin/roles`.
   - **RFC 9457 Problem Details**: erros com `incidentId` auditado em `log_errors` (`ErrorAuditor` anti-recursão + fallback FK `23503`).
   - **Translates 100% JSON (`config/locales/*.json`)**: lookup `O(1)` em memória no back-end e no front-end, sem consultas ao banco.
3. **PostgreSQL 100% Numérico (`BIGSERIAL` + `BIGINT` Epoch ms) & PK/FK Estritos**:
   - Queries SQL/Drizzle residem exclusivamente nos `Repositories` do `backend/`. O `frontend/` nunca acessa Postgres ou Redis diretamente.
   - Todas as tabelas (`roles`, `users`, `users_sessions`, `users_preferences`, `user_oauth_accounts`, `user_roles`, `role_history`, `regions`, `categories`, `pins`, `pin_videos`, `pin_submissions`, `user_checklists`, `cheat_codes`, `log_errors`) usam `BIGSERIAL` numérico (`1, 2, 3...`), `BIGINT` epoch ms (`Date.now()`) e FKs explícitas (`ON DELETE CASCADE | RESTRICT | SET NULL`).
   - `users` exige e-mail único + `@username` único (case-insensitive) e permite login via `@username` ou `email`.
   - `pins` armazena o catálogo completo de pinos verificados de `config/pins.seed.json` e contribuições aprovadas da comunidade (com `game_photo_url` e `real_photo_url` editáveis em alta resolução) distribuídos nas categorias configuradas em `config/categories.config.json`.
   - O schema relacional completo conta com **18 tabelas** (`roles`, `users`, `users_sessions`, `users_preferences`, `user_oauth_accounts`, `user_roles`, `role_history`, `regions`, `categories`, `pins`, `pin_videos`, `pin_tips`, `pin_submissions`, `user_checklists`, `user_video_votes`, `user_tip_votes`, `cheat_codes`, `log_errors`, além de `api_request_logs` e `analytics_events` de telemetria).
4. **Redis (`gta6maps:*`)**: sessões `<1ms` (`gta6maps:session:<uuid>`), cache público (`gta6maps:pins:published:v4`), circuit breaker não-bloqueante com auto-recuperação, TTL obrigatório, rate limit atômico via Lua e invalidação `SCAN + PIPELINE DEL` (proibido `KEYS *`).
5. **Algoritmos Precisos**: matemática espacial 2D, normalização planar (`[-16384..16384]` -> `[-90..90]`), bounding box, validação de URL segura (`SafeUrlValidator`) e otimização de rota em `backend/src/domain/algorithms/` com testes unitários.
6. **Zero Hardcoding (`config/*.config.json`, Sprite Atlas 2x & Assets Físicos)**: tudo configurável via JSON validado por Zod + Sprite Atlas 2x pré-gerado (`leonida-v1@2x.png`/`.json` via `frontend/scripts/build-sprite-atlas.mjs`) + validação física automatizada via `frontend/scripts/validate-assets.mjs`.
7. **Observabilidade, Telemetria LGPD & Grafana**: 6 containers em produção (Nginx, Frontend, Backend, Postgres 16, Redis 7 e Grafana em `127.0.0.1:3402`); coleta client-side condicionada a consentimento LGPD (`gta6maps-consent-v1`), flush em lote em `api_request_logs` e papel PostgreSQL somente-leitura `gta6maps_grafana_ro` sem acesso a `password_hash`.
8. **UX do Mapa & Atalhos**:
   - Mapa único padrão (`satellite`), sem seletor de camadas extras nem rodapé de atribuição poluindo a tela.
   - Barra de navegação fixa à esquerda com botão de seta (`Minimizar` / `Filtros`) mantendo a busca sempre visível.
   - Tecla `ESC` fecha modais, fecha o drawer do pino ou minimiza a barra lateral.
   - Clique em zoom-out utiliza busca espacial (`queryRenderedFeatures` em raio de 14px) com aproximação suave e seletor de desambiguação para ícones próximos.
9. **Branches & Deploys Independentes**: `main` (integrada), `backend` (`3401:3001`, `--no-deps backend`), `frontend` (`3400:3000`, `--no-deps frontend`).

---

## Topologia de Portas na VPS Compartilhada (Ryzen)

| Serviço | Container | Host (VPS) | Container | Porta Padrão | Motivo |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Front-End Web** | `gta6maps-frontend` | `3400` | `3000` | `3000` | Evita Grafana host (`3000`) e Cofrinho API (`3333`) |
| **Back-End REST** | `gta6maps-backend` | `3401` | `3001` | `3000` | Evita Grafana host (`3000`), Cofrinho (`3333`) e Frontend (`3400`) |
| **Grafana** | `gta6maps-grafana` | `127.0.0.1:3402` | `3000` | `3000` | Painel de observabilidade em tempo real atrás do Nginx |
| **PostgreSQL 16** | `gta6maps-postgres` | `127.0.0.1:5434` | `5432` | `5432` | Evita KowaMC (`5432`) e Cofrinho (`5433`); bind loopback |
| **Redis 7** | `gta6maps-redis` | `127.0.0.1:6381` | `6379` | `6379` | Evita KowaMC (`6379`) e Cofrinho (`6380`); bind loopback + senha |

---

## Regras & Catálogo de Agent Skills (`.agents/`)

- **Regra Global Sempre Ativa**: `.agents/rules/engineering-standards.md`
- **Constituição & Fluxo SDD (`github/spec-kit`)**: `.specify/memory/constitution.md` + `.agents/skills/spec-kit/` (`specs/<NNN-feature>/` para especificar, planejar, quebrar tarefas e auditar novas funcionalidades)
- **Customizadas do Projeto (7)**: `gta6maps-architecture`, `gta6maps-config`, `gta6maps-postgres`, `gta6maps-redis`, `gta6maps-maplibre`, `gta6maps-observability`, `spec-kit`
- **Frontend, React, Next.js & UI**: `vercel-react-best-practices`, `vercel-composition-patterns`, `web-design-guidelines`, `next-bundle-optimizer`, `next-cache-components-optimizer`, `frontend-design`, `shadcn`
- **Backend, TypeScript, Auth & Segurança**: `api-and-interface-design`, `code-review-and-quality`, `domain-modeling`, `differential-review`
- **Banco de Dados & Cache**: `postgres-best-practices`, `drizzle-best-practices`, `redis-core`
- **DevOps, CI/CD & QA**: `docker-build-strategies`, `docker-compose-patterns`, `gh-actions`, `playwright-best-practices`
- **SEO, Performance & Acessibilidade**: `core-web-vitals`, `accessibility`, `seo`, `programmatic-seo`, `schema`
