---
name: gta6maps-architecture
description: Guia canônico de arquitetura POO, SOLID, API REST (Pública vs Privada), RFC 9457, Framework Errors/Messages/Translates JSON-only, algoritmos precisos, separação Lógica de Negócios vs Banco e isolamento Front-End/Back-End em branches separadas.
---

# Arquitetura Canônica — GTA6Maps Brasil (POO, SOLID, REST & Isolamento)

Este projeto adota arquitetura **multi-cliente** desacoplada para suportar **Web (`frontend/`)** e futuros **Apps Mobile Nativos (iOS/Android)** consumindo a mesma **API REST (`backend/`)**.

---

## 1. Estrutura de Camadas do Back-End (`backend/src/`)

```text
backend/src/
├── config/          # EnvConfig (Zod) + ConfigRegistry (config/*.config.json)
├── shared/
│   ├── translations/# TranslationService (100% JSON em config/locales/*.json, sem DB)
│   └── messages/    # MessageResponseBuilder (respostas de sucesso padronizadas)
├── domain/
│   ├── interfaces/  # Contratos SOLID (IDatabaseClient, ICacheService, *Repository, ITranslationService)
│   ├── errors/      # Hierarquia POO AppError (RFC 9457 + i18n) + ErrorAuditor (IErrorLogRepository + AsyncLocalStorage + 23503)
│   └── algorithms/  # Algoritmos puros determinísticos (CoordinateUtils, SafeUrlValidator, RoadGraphRouter, mergeChecklists)
├── infrastructure/
│   ├── database/    # PostgresDatabase + schema.ts + schema.sql + DatabaseInitializer
│   └── cache/       # RedisCacheService (ioredis v6 + circuit breaker + Lua rate limit + SCAN/PIPELINE)
├── repositories/    # Acesso exclusivo a Postgres (User, Session, Role, ErrorLog, Telemetry, AdminOps, Pin, Checklist, Community)
├── services/        # Lógica de negócios pura + DI (Auth, Role, Pin, Checklist, Community, Telemetry, GeoIp, AdminOps, Health)
└── presentation/
    └── http/
        ├── middlewares/  # AuthGuard (JWT + sessão Redis/PG + RBAC roles/permissions)
        ├── controllers/  # Parsing Zod + chamadas aos Services + resposta localizada
        └── routes/       # publicRoutes (/v1/public/*) e privateRoutes (/v1/*)
```

---

## 2. Regras de Ouro POO, SOLID & REST

1. **Injeção de Dependência (DIP)**: nenhum `Service` instancia `new PostgresDatabase()` ou `new RedisCacheService()`; recebe interfaces no construtor.
2. **Separação Pública vs Privada**:
   - **`/v1/public/*`**: sem sessão (`health`, `status`, `config`, `enums`, `assets`, `translations`, `auth/register`, `auth/login`).
   - **`/v1/*`**: protegido por `AuthGuard` (`@fastify/jwt` + `AuthService.validateSession` Redis `<1ms` / fallback PG + RBAC).
3. **Framework Errors, Messages & Translates**:
   - Erros seguem RFC 9457 (`application/problem+json`) traduzidos em memória via `TranslationService` (`config/locales/*.json`) com `incidentId` auditado em `log_errors`.
   - No `frontend/`, `TranslationProvider` + `useTranslation()` + `ErrorMapper` padronizam mensagens e exibição de `incidentId`.
4. **Branches Independentes**:
   - `main`: base integrada (`main-deploy.yml`).
   - `backend`: deploy isolado do `gta6maps-backend` (`3401:3001`) via `backend-deploy.yml` (`--no-deps backend`).
   - `frontend`: deploy isolado do `gta6maps-frontend` (`3400:3000`) via `frontend-deploy.yml` (`--no-deps frontend`).
