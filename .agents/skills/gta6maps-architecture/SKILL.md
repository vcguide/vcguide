---
name: gta6maps-architecture
description: Guia canônico de arquitetura POO, SOLID, API REST (Pública vs Privada), RFC 9457, algoritmos precisos, separação Lógica de Negócios vs Banco e isolamento Front-End/Back-End em branches separadas para o GTA6Maps Brasil.
---

# Arquitetura Canônica — GTA6Maps Brasil (POO, SOLID, REST & Isolamento)

Este projeto adota arquitetura **multi-cliente** desacoplada para suportar **Web (`frontend/`)** e futuros **Apps Mobile Nativos (iOS/Android)** consumindo a mesma **API REST (`backend/`)**.

---

## 1. Estrutura de Camadas do Back-End (`backend/src/`)

```text
backend/src/
├── config/          # EnvConfig (Zod) + ConfigRegistry (lê config/*.config.json)
├── domain/
│   ├── interfaces/  # Contratos SOLID (IDatabaseClient, ICacheService, IConfigProvider, *Repository)
│   ├── errors/      # Hierarquia POO AppError (RFC 9457) + ErrorAuditor
│   └── algorithms/  # Algoritmos puros e determinísticos (CoordinateUtils, RouteOptimizer, VideoUrlParser)
├── infrastructure/
│   ├── database/    # PostgresDatabase (pg.Pool + Drizzle) + schema.ts (PK/FK estritos)
│   └── cache/       # RedisCacheService (ioredis v6 + circuit breaker + SCAN/PIPELINE)
├── repositories/    # Acesso exclusivo a Postgres/Redis (SQL parametrizado e transações)
├── services/        # Lógica de negócios pura + orquestração via interfaces injetadas (DIP)
└── presentation/
    └── http/
        ├── middlewares/  # AuthGuard (/v1/* privado) e RateLimit
        ├── controllers/  # Parsing Zod de Request + chamadas aos Services + resposta REST
        └── routes/       # publicRoutes (/v1/public/*) e privateRoutes (/v1/*)
```

---

## 2. Regras de Ouro POO, SOLID & REST

1. **Injeção de Dependência (DIP)**: nenhum `Service` instancia `new PostgresDatabase()` ou `new RedisCacheService()`. Recebe interfaces no `constructor(...)`.
2. **Separação Pública vs Privada**:
   - **`/v1/public/*`**: sem sessão; lê dados cacheados no Redis / Postgres (`health`, `status`, `config`, `enums`, `assets`, catálogo de pinos, cheats).
   - **`/v1/*`**: protegido por `AuthGuard`; exige usuário autenticado e escopo por `userId` ou `role` (`moderator`/`admin`).
3. **Respostas de Erro RFC 9457**:
   - Toda exceção tratada pelo global error handler do Fastify retorna `Content-Type: application/problem+json` com `{ type, title, status, detail, code, incidentId, timestamp }`.
4. **Algoritmos Precisos**:
   - Toda matemática 2D (conversão planar, distância, bounding box, rota de colecionáveis) e parsing determinístico (URLs de vídeo/timestamps) fica em `domain/algorithms/` com testes unitários obrigatórios no Vitest.

---

## 3. Isolamento do Front-End (`frontend/src/`) & Branches

- O `frontend/` é um cliente puro das APIs REST do `backend/` via `HttpClient` (`src/services/api/`), sem qualquer dependência de `pg`, `drizzle-orm` ou `ioredis`.
- **Branches independentes**:
  - `main`: linha base integrada.
  - `backend`: altera e publica exclusivamente o container `gta6maps-backend` (`3401:3001`) via `.github/workflows/backend-deploy.yml` (`--no-deps backend`).
  - `frontend`: altera e publica exclusivamente o container `gta6maps-frontend` (`3400:3000`) via `.github/workflows/frontend-deploy.yml` (`--no-deps frontend`).
