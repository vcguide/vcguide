# Technical Implementation Plan: <FEATURE_TITLE>

- **Feature Slug:** `<NNN-feature-slug>`
- **Spec:** `./spec.md`
- **Status:** `Draft`
- **Updated At:** `<YYYY-MM-DD>`

---

## 1. Resumo Arquitetural
Descreva em 3–6 linhas a abordagem técnica escolhida conectando `config/`, `backend/` e `frontend/`.

## 2. Constitution Check Gate (`.specify/memory/constitution.md`)

| Artigo | Regra Verificada | Status | Observações / Evidência |
| :--- | :--- | :---: | :--- |
| **Art. I** | POO/SOLID (`Controller -> Service -> Repository`), DI e isolamento REST | `[ ] OK` | |
| **Art. II** | Separação `/v1/public/*` vs `/v1/*`, RFC 9457, Translates 100% JSON, Swagger | `[ ] OK` | |
| **Art. III** | PostgreSQL `BIGSERIAL` numérico, `BIGINT` epoch ms, PK/FK estritos | `[ ] OK` | |
| **Art. IV** | Redis `gta6maps:*`, TTL, circuit breaker, `SCAN + PIPELINE` | `[ ] OK` | |
| **Art. V** | Zero hardcoding (`config/*.config.json` + Zod), SVG/`sharp`, `validate:assets` | `[ ] OK` | |
| **Art. VI** | LGPD Art. 18, consentimento, Grafana `_ro`, GeoIP comercial, `/creditos`/`/dmca` | `[ ] OK` | |
| **Art. VII** | PT-BR padrão + EN-US paridade, MapLibre WebGL2 symbol/DOM safe | `[ ] OK` | |
| **Art. VIII** | Suíte completa (`lint`, `typecheck`, `test`, `build`) + 3 branches | `[ ] OK` | |

## 3. Matriz de Skills Acionadas
Liste as skills do `.agents/skills/` obrigatórias para esta feature:
- **Projeto (`gta6maps-*`)**: `<ex.: gta6maps-architecture, gta6maps-postgres, gta6maps-redis, gta6maps-config>`
- **Ecossistema**: `<ex.: api-and-interface-design, drizzle-best-practices, vercel-react-best-practices, seo, code-review-and-quality>`

## 4. Modelagem de Dados, Config & Cache
### 4.1 PostgreSQL (`backend/src/infrastructure/database/schema.ts` & `schema.sql`)
- Tabelas/colunas novas ou alteradas (`BIGSERIAL`, `BIGINT` ms, FKs explícitas).
- Documentar em `./data-model.md` se houver novas entidades.

### 4.2 Redis (`gta6maps:*`)
- Chaves, formato de valor e TTL obrigatório.
- Estratégia de invalidação (`SCAN + PIPELINE DEL` ou `del`).

### 4.3 Configuração JSON & Traduções (`config/*.config.json` & `config/locales/*.json`)
- Chaves adicionadas em `config/*.config.json` + schemas Zod.
- Novas chaves adicionadas em paridade nos arquivos `config/locales/pt-BR.json` e `config/locales/en-US.json`.

## 5. Contratos de API REST (`./contracts/`)
- **Rotas Públicas (`/v1/public/*`)**: `METHOD /v1/public/...`
- **Rotas Privadas (`/v1/*`)**: `METHOD /v1/...` (permissão RBAC exigida)
- Códigos HTTP de erro RFC 9457 e `messageKey` usados.

## 6. Arquitetura Front-End (`frontend/src/`)
- Clientes POO em `frontend/src/services/api/`
- Store Zustand / TanStack Query keys
- Páginas/Componentes Next.js 16 (Server vs Client Components, Core Web Vitals, a11y, SEO)

## 7. Plano de Verificação & Rollback
- **Testes unitários e de integração**: quais `.test.ts` criar ou atualizar.
- **Comandos obrigatórios**:
  - Back-end: `lint`, `typecheck`, `test`, `build`
  - Front-end: `validate:assets`, `lint`, `typecheck`, `test`, `build`
- **Riscos & Rollback**: plano simples de reversão segura se algo falhar em produção.
