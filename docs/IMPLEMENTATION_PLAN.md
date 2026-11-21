# Plano de Implementação — GTA6Maps Brasil (Arquitetura Desacoplada)

> **Status Atual:** Fase 0 refatorada e concluída — Front-End (`frontend/`) e Back-End (`backend/`) separados em containers e branches independentes (`main`, `backend`, `frontend`), motor configurável via `config/*.config.json`, 33 Agent Skills + regra global `always_on` em `.agents/`, Docker Compose sem colisão com KowaMC/Cofrinho e 4 pipelines GitHub Actions isolados.

---

## 1. Requisitos Arquiteturais & Padrões Obrigatórios

Todos os padrões abaixo estão codificados em `.agents/rules/engineering-standards.md` e nas skills em `.agents/skills/`:

1. **POO & SOLID Estritos**: camadas `Controllers -> Services -> Repositories -> Domain/Algorithms -> Infrastructure` com Injeção de Dependência via interfaces (`IDatabaseClient`, `ICacheService`, `IConfigProvider`, `IHealthRepository`, `IErrorAuditor`, `ITokenVerifier`).
2. **API REST (Pública vs Privada) & RFC 9457**:
   - **`/v1/public/*`**: rotas públicas sem sessão (`health`, `status`, `config`, `enums`, `assets`, leitura do mapa e cheats).
   - **`/v1/*`**: rotas privadas protegidas por `AuthGuard` (`401`/`403` em `application/problem+json` com `incidentId` rastreado em `log_errors`).
   - Documentação OpenAPI/Swagger em `/docs`.
3. **Separação Lógica de Negócios vs Banco & Integridade Referencial (PK/FK)**:
   - Toda consulta Drizzle/SQL fica isolada nos `Repositories` do `backend/`.
   - Todas as tabelas relacionais possuem PK/FK explícitas (`ON DELETE CASCADE | RESTRICT | SET NULL`).
   - Esquema híbrido: Better Auth (`user`, `session`, `account`, `verification`) com `text` IDs; tabelas de domínio com `BIGSERIAL` numérico + `BIGINT` epoch ms (`Date.now()`).
4. **Redis (`gta6maps:*`)**: circuit breaker não-bloqueante, TTL obrigatório, rate limit deslizante e invalidação `SCAN + PIPELINE DEL` (nunca `KEYS *`).
5. **Algoritmos Precisos (`backend/src/domain/algorithms/CoordinateUtils.ts`)**: normalização planar `identity` `[-90, 90]`, filtragem por bounding box, otimização de rotas de colecionáveis (*Nearest-Neighbor + 2-opt*) e união idempotente de checklist (`mergeChecklists`).
6. **Zero Hardcoding (`config/*.config.json`)**: 8 arquivos JSON validados por Zod controlam textos, SEO, assets/ícones, camadas de mapa, regiões, categorias, tema, provedores de vídeo e ENUMs.

---

## 2. Arquitetura de Containers, Portas & Branches

| Serviço / Branch | Container | Porta VPS | Porta Default | Motivo / Isolamento |
| :--- | :--- | :---: | :---: | :--- |
| **Front-End** (`frontend`) | `gta6maps-frontend` | `3400` | `3000` | Evita KowaMC Grafana (`3000`) e Cofrinho (`3333`). Deploy via `--no-deps frontend`. |
| **Back-End** (`backend`) | `gta6maps-backend` | `3401` | `3000`/`3001` | Evita KowaMC (`3000`), Cofrinho (`3333`) e Front-End (`3400`). Deploy via `--no-deps backend`. |
| **PostgreSQL 16** | `gta6maps-postgres` | `127.0.0.1:5434` | `5432` | Evita KowaMC (`5432`) e Cofrinho (`5433`), bind loopback seguro. |
| **Redis 7** | `gta6maps-redis` | `127.0.0.1:6381` | `6379` | Evita KowaMC (`6379`) e Cofrinho (`6380`), bind loopback + `--requirepass`. |

---

## 3. Roadmap de Fases (Fases 0 a 5)

### Fase 0 — Arquitetura Split Front/Back, Motor JSON, Skills & CI/CD (`Concluída`)
- `config/*.config.json` (8 arquivos configuráveis sem hardcoding).
- `backend/` Fastify 5 POO/SOLID + Swagger `/docs` + Drizzle schema PK/FK + Redis v6 circuit breaker + `CoordinateUtils` + Vitest.
- `frontend/` Next.js 16 Standalone cliente REST puro (`HttpClient` + `LocalConfigLoader`) sem acesso a banco/Redis.
- `docker-compose.yml` (4 containers) e workflows isolados (`backend-ci.yml`, `backend-deploy.yml`, `frontend-ci.yml`, `frontend-deploy.yml`).
- Branches `main`, `backend` e `frontend` alinhadas.

### Fase 1 — Migrações SQL, Busca PT-BR, Better Auth & Seed Config-Driven
- Gerar migração Drizzle em `backend/drizzle/` + extensões `unaccent` e `pg_trgm` + índices GIN PT-BR.
- Runner `backend/src/infrastructure/database/migrate.ts` + seed lendo diretamente `config/regions.config.json` e `config/categories.config.json`.
- Configurar Better Auth no `backend/` (`/v1/auth/*`, Google + Discord OAuth, plugin `admin`) integrado ao `AuthGuard`.

### Fase 2 — Motor MapLibre GL JS v6 + Endpoints Públicos de Mapa + UI Desktop/Mobile
- Endpoints `GET /v1/public/pins` (GeoJSON cacheado em `gta6maps:pins:published:v1`) e `GET /v1/public/pins/:slug`.
- Pipeline de tiles WebP `{z}/{x}/{y}.webp` e Sprite Atlas 2x lendo `config/assets.config.json` e `config/map.config.json`.
- Componente `LeonidaMap` (`setWorkerUrl`, `projection: 'identity'`, `symbol` layer GPU, `setFeatureState`), sidebar desktop e **Bottom Sheet** mobile.

### Fase 3 — Vídeos Curtos (Lazy Facade) & Checklist Híbrido (Local + Nuvem)
- Parser determinístico de vídeo no `backend` e `frontend` dirigido por `config/video-providers.config.json`.
- Componente `VideoFacadeCard` com thumbnail leve e crédito visível ao criador BR.
- Store `Zustand` (`localStorage`) + `POST /v1/checklist/sync` (usando `CoordinateUtils.mergeChecklists`) e `PATCH /v1/checklist/:pinId`.

### Fase 4 — Crowdsourcing BR, Moderação Atômica & Rate Limit Redis
- `POST /v1/public/submissions` (ou autenticado `/v1/submissions`) protegido por `RedisCacheService.checkRateLimit()`.
- Painel `/admin/moderacao` no `frontend/` consumindo `/v1/admin/submissions` com transação SQL + invalidação Redis (`SCAN + PIPELINE DEL`).

### Fase 5 — SEO Programático PT-BR, Códigos de Trapaça, Rotas de Coleta & Lançamento
- Endpoints `GET /v1/public/cheats` e `POST /v1/public/routes/optimize` (`CoordinateUtils.optimizeCollectibleRoute`).
- Páginas SSR/ISR `/locais/[slug]`, `/categorias/[slug]`, `/regioes/[slug]` e `/codigos-de-trapaca/[plataforma]` com JSON-LD (`VideoObject`, `BreadcrumbList`) e Core Web Vitals.
