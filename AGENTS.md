# GTA6Maps Brasil — Diretrizes Mestras de Engenharia & Arquitetura

Projeto brasileiro de mapa interativo para **GTA 6 (Leonida & Vice City)** construído com arquitetura **desacoplada Front-End + Back-End + Configuração JSON**, focado em escalabilidade multi-cliente (Web hoje, iOS/Android no futuro), performance WebGL2 (60fps), guias curtos em vídeo com crédito a criadores BR e SEO programático PT-BR.

---

## Requisitos Arquiteturais Inegociáveis

1. **POO & SOLID**: Programação Orientada a Objetos estrita com separação em camadas (`Controller -> Service -> Repository -> Infrastructure/Domain`) e Injeção de Dependência via interfaces.
2. **API REST (Pública vs Privada) & RFC 9457**:
   - **API Pública (`/v1/public/*`)**: sem autenticação (`health`, `status`, `config`, `enums`, `assets`, catálogo público).
   - **API Privada (`/v1/*`)**: protegida por `AuthGuard` (`userId` / RBAC `admin`/`moderator`).
   - Todos os erros HTTP seguem **RFC 9457 Problem Details** com `incidentId` auditado em `log_errors`.
3. **Separação Lógica de Negócios vs Banco & PK/FK Estritos**:
   - Queries SQL/Drizzle ficam exclusivamente nos `Repositories` do `backend/`. O `frontend/` é cliente REST puro e **nunca** acessa Postgres ou Redis diretamente.
   - Toda relação no PostgreSQL possui `PRIMARY KEY` e `FOREIGN KEY` explícitas (`ON DELETE CASCADE | RESTRICT | SET NULL`).
   - Esquema híbrido: Better Auth (`user`, `session`, `account`, `verification`) com `text` IDs + `timestamp`; tabelas de domínio com `BIGSERIAL` numérico + `BIGINT` epoch ms (`Date.now()`).
4. **Redis (`gta6maps:*`)**: circuit breaker não-bloqueante, TTL obrigatório, rate limit deslizante e invalidação via `SCAN + PIPELINE DEL` (proibido `KEYS *`).
5. **Algoritmos Precisos**: matemática espacial 2D, normalização planar, bounding box, otimização de rota de colecionáveis e parsing determinístico residem em `backend/src/domain/algorithms/` com testes unitários.
6. **Zero Hardcoding (`config/*.config.json`)**: textos, tema, assets/ícones, regiões, categorias, camadas do mapa, provedores de vídeo e ENUMs vivem em JSONs validados por Zod e servidos via API.
7. **Branches & Deploys Independentes**:
   - `main`: linha base integrada.
   - `backend`: deploy isolado do container `gta6maps-backend` (`3401:3001`) sem reiniciar o frontend.
   - `frontend`: deploy isolado do container `gta6maps-frontend` (`3400:3000`) sem reiniciar backend/bancos.

---

## Topologia de Portas na VPS Compartilhada (Ryzen)

Convivendo na mesma máquina que **KowaMC/panel** e **Cofrinho**:

| Serviço | Container | Host (VPS) | Container | Porta Padrão | Motivo |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Front-End Web** | `gta6maps-frontend` | `3400` | `3000` | `3000` | Evita Grafana (`3000`) e Cofrinho API (`3333`) |
| **Back-End REST** | `gta6maps-backend` | `3401` | `3001` | `3000` | Evita Grafana (`3000`), Cofrinho (`3333`) e Frontend (`3400`) |
| **PostgreSQL 16** | `gta6maps-postgres` | `127.0.0.1:5434` | `5432` | `5432` | Evita KowaMC (`5432`) e Cofrinho (`5433`); bind loopback |
| **Redis 7** | `gta6maps-redis` | `127.0.0.1:6381` | `6379` | `6379` | Evita KowaMC (`6379`) e Cofrinho (`6380`); bind loopback + senha |

---

## Regras & Catálogo de Agent Skills (`.agents/`)

- **Regra Global Sempre Ativa**: `.agents/rules/engineering-standards.md`
- **Customizadas do Projeto (5)**: `gta6maps-architecture`, `gta6maps-config`, `gta6maps-postgres`, `gta6maps-redis`, `gta6maps-maplibre`
- **Frontend, React, Next.js & UI**: `vercel-react-best-practices`, `vercel-composition-patterns`, `web-design-guidelines`, `next-bundle-optimizer`, `next-cache-components-optimizer`, `frontend-design`, `shadcn`, `open-map-stack`
- **Backend, TypeScript, Auth & Segurança**: `api-and-interface-design`, `code-review-and-quality`, `domain-modeling`, `better-auth-best-practices`, `differential-review`
- **Banco de Dados & Cache**: `postgres-best-practices`, `drizzle-best-practices`, `redis-core`
- **DevOps, CI/CD & QA**: `docker-build-strategies`, `docker-compose-patterns`, `gh-actions`, `playwright-best-practices`
- **SEO, Performance, Acessibilidade & Marketing**: `core-web-vitals`, `accessibility`, `seo`, `programmatic-seo`, `schema`, `copywriting`, `cro`, `analytics`
