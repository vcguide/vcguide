<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# GTA6Maps Brasil — Diretrizes de Engenharia & Contexto

Projeto brasileiro de mapa interativo para **GTA 6 (Leonida & Vice City)** focado em performance WebGL2 (60fps em mobile e desktop), checklist sem login com sincronização opcional na nuvem, **guias curtos em vídeo dentro dos pinos com crédito a criadores BR** e SEO programático em Português do Brasil.

---

## Stack Principal

- **Web Full-Stack**: Next.js 16 (`App Router`, `output: "standalone"`, `cacheComponents: true`), React 19, TypeScript 5, Tailwind CSS v4, shadcn/ui (`base-nova` / `@base-ui/react`), Lucide Icons.
- **Motor de Mapa**: MapLibre GL JS v6 (`maplibre-gl`, ESM-only, WebGL2 GPU Sprite Atlas + `symbol` layer, `setWorkerUrl`, CRS planar, `setFeatureState`).
- **Estado & Fetching**: Zustand v5 (`localStorage` checklist + filtros) + TanStack Query v5.
- **Banco, Cache & Auth**: PostgreSQL 16 + Drizzle ORM (`drizzle-orm`, `pg`) + Redis 7 (`ioredis` v6 com circuit breaker não-bloqueante) + Better Auth (`better-auth`, `@better-auth/drizzle-adapter`) + Zod.

---

## Topologia de Portas na VPS Compartilhada (Ryzen)

Este projeto roda na mesma máquina que **KowaMC/panel** e **Cofrinho**. Nunca altere as portas sem verificar conflitos:

| Serviço | Container | Host (VPS) | Container | Porta Padrão | Motivo |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Web App** | `gta6maps-web` | `3400` | `3000` | `3000` | Evita conflito com Grafana (`3000`) e Cofrinho API (`3333`) |
| **PostgreSQL** | `gta6maps-postgres` | `127.0.0.1:5434` | `5432` | `5432` | Evita conflito com KowaMC (`5432`) e Cofrinho (`5433`); bind loopback |
| **Redis** | `gta6maps-redis` | `127.0.0.1:6381` | `6379` | `6379` | Evita conflito com KowaMC (`6379`) e Cofrinho (`6380`); bind loopback + senha |

---

## Convenções Arquiteturais Obrigatórias

1. **Esquema Híbrido no Postgres**:
   - Better Auth gerencia `user`, `session`, `account`, `verification` com `text` IDs e `timestamp` nativos.
   - Todas as tabelas de domínio (`regions`, `categories`, `pins`, `pin_videos`, `pin_submissions`, `user_checklists`, `cheat_codes`, `log_errors`) usam `BIGSERIAL` numérico (`mode: 'number'`) e timestamps numéricos `BIGINT` Unix epoch ms (`Date.now()`).
2. **Next.js 16 Regras Críticas**:
   - Use `proxy.ts` (nunca `middleware.ts`).
   - Com `cacheComponents: true`, endpoints dinâmicos (`GET /api/*`) devem ler `request.url` ou usar `connection()`, e leituras de cookies/sessão em páginas devem ficar isoladas em `<Suspense>`.
3. **MapLibre v6 & Vídeos**:
   - Nunca renderize milhares de pinos com `new Marker()` (DOM). Use GeoJSON + camada `symbol` + IDs numéricos para `setFeatureState()`.
   - Carregue vídeos (YouTube/Shorts/TikTok/Reels) exclusivamente sob demanda via padrão **Lazy Facade** ao clicar para reproduzir.
4. **Redis (`gta6maps:*`)**:
   - Toda chave usa prefixo `gta6maps:`. Nunca use `KEYS *`; invalide com `SCAN + PIPELINE DEL` dentro do circuit breaker.

---

## Catálogo de Agent Skills Instaladas (`.agents/skills/`)

- **Customizadas do Projeto**: `gta6maps-postgres`, `gta6maps-redis`, `gta6maps-maplibre`
- **Frontend, React, Next.js & UI**: `vercel-react-best-practices`, `vercel-composition-patterns`, `web-design-guidelines`, `next-bundle-optimizer`, `next-cache-components-optimizer`, `frontend-design`, `shadcn`, `open-map-stack`
- **Backend, TypeScript, Auth & Segurança**: `api-and-interface-design`, `code-review-and-quality`, `domain-modeling`, `better-auth-best-practices`, `differential-review`
- **Banco de Dados & Cache**: `postgres-best-practices`, `drizzle-best-practices`, `redis-core`
- **DevOps, CI/CD & QA**: `docker-build-strategies`, `docker-compose-patterns`, `gh-actions`, `playwright-best-practices`
- **SEO, Performance, Acessibilidade & Marketing**: `core-web-vitals`, `accessibility`, `seo`, `programmatic-seo`, `schema`, `copywriting`, `cro`, `analytics`
