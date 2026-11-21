# 🌴 GTA6Maps Brasil

Mapa interativo brasileiro para **Grand Theft Auto VI (Leonida & Vice City)** — focado em velocidade, interface mobile-first (segunda tela para console/PC), checklist sem cadastro obrigatório com sincronização opcional na nuvem e **guias curtos em vídeo diretamente em cada pino** com crédito aos criadores brasileiros.

---

## 🛠️ Stack Tecnológica

- **Framework Web**: Next.js 16 (`App Router`, `output: "standalone"`), React 19, TypeScript
- **Motor de Mapa**: MapLibre GL JS v6 (WebGL2, Sprite Atlas GPU, `setFeatureState`, CRS planar)
- **Estilização & UI**: Tailwind CSS v4, shadcn/ui (`base-nova`), Lucide Icons
- **Estado & Dados**: Zustand v5 (`localStorage` checklist) + TanStack Query v5 + Zod
- **Banco de Dados & Cache**: PostgreSQL 16 (`pg_trgm`, `unaccent`, Drizzle ORM) + Redis 7 (`ioredis` v6 com circuit breaker)
- **Autenticação**: Better Auth (Google & Discord OAuth + papel de moderação/admin)
- **Infraestrutura**: Docker (`node:24-slim`), Docker Compose e GitHub Actions

---

## 🐳 Topologia de Portas na VPS Compartilhada (Ryzen)

O projeto convive na mesma máquina com **KowaMC/panel** e **Cofrinho**, utilizando portas isoladas para evitar conflitos:

| Serviço | Container | Porta no Host (VPS) | Porta Default | Motivo da Alteração |
| :--- | :--- | :---: | :---: | :--- |
| **GTA6Maps Web** | `gta6maps-web` | `3400` | `3000` | Evita conflito com Grafana do KowaMC (`3000`) e API do Cofrinho (`3333`). |
| **GTA6Maps Postgres** | `gta6maps-postgres` | `127.0.0.1:5434` | `5432` | Evita conflito com Postgres do KowaMC (`5432`) e Cofrinho (`5433`), com bind apenas local. |
| **GTA6Maps Redis** | `gta6maps-redis` | `127.0.0.1:6381` | `6379` | Evita conflito com Redis do KowaMC (`6379`) e Cofrinho (`6380`), com bind apenas local + senha. |

> **Nota para restauração**: cada mapeamento em `docker-compose.yml` possui um bloco de comentário explicando como restaurar para a porta padrão caso o projeto passe a rodar em servidor dedicado.

---

## 🚀 Executando Localmente

### Via Docker Compose
```bash
cp .env.example .env
docker compose up -d --build
```
Acesse `http://localhost:3400` e verifique `http://localhost:3400/api/health`.

### Desenvolvimento Local (Node 24+)
```bash
npm install
npm run dev
```

### Scripts Principais
- `npm run lint` — ESLint (`eslint-config-next`)
- `npm run typecheck` — Verificação estrita TypeScript (`tsc --noEmit`)
- `npm test` — Testes unitários com Vitest
- `npm run build` — Build de produção standalone
- `npm run db:generate` / `npm run db:migrate` — Migrações Drizzle ORM
