# Plano de Implementação — GTA6Maps Brasil

> **Status Atual:** Fase 0 concluída (Next.js 16.4.6 + 31 Agent Skills em `.agents/skills/` + Docker/Compose com portas isoladas da VPS compartilhada + GitHub Actions `ci.yml` e `deploy.yml`).

---

## 1. Visão do Produto & Diferenciais Competitivos (Brasil)

Com base na análise do **`gta6gps.com`** e do **`gamersky.com/tools/map/gta6/`**, o **GTA6Maps Brasil** combina velocidade, clareza de interface e recursos ausentes nos concorrentes:

1. **Guias Curtos em Vídeo dentro de cada Pino (Diferencial Principal):**
   - Suporte a vídeos curtos (**YouTube / Shorts** com timestamp `?start=`, **TikTok**, **Instagram Reels**) carregados sob demanda via padrão **Lazy Facade**.
   - **Crédito visível ao criador BR** (nome do canal + link), viabilizando parcerias orgânicas com criadores de GTA 6.
2. **Mobile-First ("Segunda Tela" para Console/PC):**
   - No celular, busca superior compacta + chips rápidos + **Bottom Sheet** deslizável ao tocar em um pino.
3. **Checklist Sem Fricção + Sincronização Opcional na Nuvem:**
   - Marcação instantânea em `localStorage` (`Zustand`), com união idempotente para nuvem ao entrar via **Google ou Discord** (`Better Auth`).
4. **Crowdsourcing Gamificado + Moderação:**
   - Envio de novos pontos/vídeos clicando no mapa para capturar `(x, y)` exatos, fila de moderação atômica e ranking de contribuidores.
5. **SEO Programático em PT-BR:**
   - Rotas SSR/ISR (`/locais/[slug]`, `/categorias/[slug]`, `/regioes/[slug]`, `/codigos-de-trapaca`) com JSON-LD (`VideoObject`, `BreadcrumbList`, `FAQPage`) e OpenGraph dinâmico.

---

## 2. Stack Tecnológica

- **Framework Web:** Next.js `16.4.6` (`App Router`, `output: "standalone"`, `cacheComponents: true`), React `19.3`, TypeScript `5`
- **Motor de Mapa:** MapLibre GL JS `6.19.0` (WebGL2, Sprite Atlas GPU, CRS planar `identity`/`addProjection`, `setFeatureState`)
- **UI & Estilo:** Tailwind CSS `4.3.3`, shadcn/ui `4.23.0` (`base-nova` / `@base-ui/react`), Lucide Icons
- **Estado & Dados:** Zustand `5.1.0`, TanStack Query `5.108.2`, Zod `4.6.7`
- **Banco & Cache:** PostgreSQL `16` (`unaccent`, `pg_trgm`, `tsvector`, Drizzle ORM `0.45.4`) + Redis `7` (`ioredis` `6.0.0` com circuit breaker)
- **Autenticação:** Better Auth `1.7.27` (Google + Discord OAuth + plugin `admin`)
- **Infraestrutura:** Docker (`node:24-slim`), Docker Compose, GitHub Actions

---

## 3. Auditoria de Portas na VPS Compartilhada (Ryzen)

| Projeto | Serviço / Container | Porta no Host (VPS) | Porta Default |
| :--- | :--- | :---: | :---: |
| **KowaMC/panel** | `panel_grafana` / `panel_nginx` | `3000` / `8800` | `3000` / `80` |
| **KowaMC/panel** | `db_postgres` / `db_redis` | `5432` / `6379` | `5432` / `6379` |
| **KowaMC/panel** | `sys_loki` / `prometheus` / `alertmanager` | `3100` / `9090` / `9093` | padrão |
| **Cofrinho** | `cofrinho-api` / `postgres` / `redis` | `3333` / `5433` / `6380` | `3000` / `5432` / `6379` |
| **GTA6Maps** | `gta6maps-web` | **`3400`** | `3000` |
| **GTA6Maps** | `gta6maps-postgres` | **`127.0.0.1:5434`** | `5432` |
| **GTA6Maps** | `gta6maps-redis` | **`127.0.0.1:6381`** | `6379` |

---

## 4. Roadmap de Fases (Fases 0 a 5)

### Fase 0 — Fundação, Skills, Docker & CI/CD (`Concluída`)
- Scaffold Next.js 16 + Tailwind v4 + shadcn/ui + dependências.
- Schema Drizzle híbrido + pool Postgres + Redis v6 circuit breaker + `/api/health` + Vitest.
- 31 Agent Skills em `.agents/skills/` + `AGENTS.md`.
- `Dockerfile`, `docker-compose.yml` (portas `3400`, `5434`, `6381`) e `.github/workflows/{ci,deploy}.yml`.

### Fase 1 — Persistência Real, Busca PT-BR, Better Auth & Seed Inicial
- Migração Drizzle inicial + extensões `unaccent` e `pg_trgm` + índices GIN para busca em português.
- Runner de migração automática (`src/server/db/migrate.ts`).
- Better Auth (`src/lib/auth.ts`, `/api/auth/[...all]`) com Google + Discord OAuth e role `admin`.
- Seed inicial (`src/server/db/seed.ts`) com regiões de Leonida, taxonomia PT-BR e códigos iniciais.

### Fase 2 — Motor do Mapa MapLibre v6 + Pipeline de Tiles + UI Desktop & Mobile
- Scripts de geração de pirâmide de tiles `{z}/{x}/{y}.webp` e Sprite Atlas 2x (`sharp`).
- Componente client-only `LeonidaMap` (`setWorkerUrl`, CRS planar, `symbol` layer GPU, `setFeatureState`).
- Sidebar retrátil no desktop + busca + contadores + Mobile Bottom Sheet + deep-link (`/mapa?pin=...`).

### Fase 3 — Guias em Vídeo (Lazy Facade) & Checklist Híbrido
- Parser/validador Zod de URLs YouTube/Shorts/TikTok/Reels + componente `VideoFacadeCard` com créditos ao criador.
- Store `Zustand` (`localStorage`) + `POST /api/checklist/sync` (união idempotente ao logar) + `PATCH /api/checklist`.

### Fase 4 — Crowdsourcing Brasileiro, Painel de Moderação & Anti-Spam
- Modo *"Sugerir Ponto"* clicando no mapa + envio de vídeo com crédito.
- Rate limiter no Redis (`gta6maps:ratelimit:*`).
- Painel `/admin/moderacao` protegido por role + transação atômica + invalidação síncrona de cache Redis e `revalidateTag`.

### Fase 5 — SEO Programático PT-BR, Códigos de Trapaça & Lançamento
- Páginas SSR/ISR `/locais/[slug]`, `/categorias/[slug]`, `/regioes/[slug]`, `/codigos-de-trapaca/[plataforma]`.
- `sitemap.ts`, `robots.ts`, `opengraph-image.tsx` dinâmico e JSON-LD (`VideoObject`, `BreadcrumbList`, `FAQPage`).
- Auditoria Playwright + Core Web Vitals e subida final atrás de Nginx/Cloudflare na VPS.
