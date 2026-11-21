---
trigger: always_on
description: Padrões arquiteturais e de engenharia obrigatórios do GTA6Maps Brasil (POO, SOLID, REST, API Pública/Privada, PostgreSQL PK/FK BIGSERIAL/BIGINT, Redis, Separação Lógica de Negócios vs Banco, Framework Errors/Messages/Translates JSON, Zero Hardcoding e Isolamento Front-End/Back-End).
---

# Padrões de Engenharia Obrigatórios — GTA6Maps Brasil

Estes requisitos são **inegociáveis** em todo código novo ou alterado no repositório (`backend/`, `frontend/`, `config/` e futuros clientes mobile):

1. **POO & SOLID em Todas as Camadas**:
   - **SRP**: Cada classe/módulo tem uma única responsabilidade (`Controller` apenas HTTP/validação Zod; `Service` apenas regras de negócio/orquestração; `Repository` apenas persistência SQL/Redis; `Domain/Algorithms` apenas lógica pura determinística).
   - **OCP & LSP**: Novos cargos, provedores de vídeo, idiomas (`config/locales/*.json`), camadas de mapa ou assets são estendidos via configuração/interfaces sem quebrar contratos.
   - **ISP & DIP**: Services dependem exclusivamente de interfaces (`IDatabaseClient`, `ICacheService`, `IConfigProvider`, `ITranslationService`, `*Repository`) injetadas via construtor (`Dependency Injection`), nunca de instâncias concretas globais acopladas.

2. **API REST, Contratos Públicos vs Privados & Framework Errors/Messages/Translates**:
   - **API Pública (`/v1/public/*`)**: rotas abertas sem autenticação (`health`, `status`, `config`, `enums`, `assets`, `translations`, `auth/register`, `auth/login`, catálogo público do mapa).
   - **API Privada (`/v1/*`)**: protegida por `AuthGuard` (`@fastify/jwt` + sessão ativa Redis/PostgreSQL + RBAC por cargo/permissão). Retorna `401` quando não autenticado e `403` quando sem cargo/permissão adequada.
   - **RFC 9457 Problem Details + Tradução JSON**: todo erro HTTP retorna `application/problem+json` com `type`, `title`, `status`, `detail`, `code`, `messageKey`, `incidentId` e `timestamp`.
   - **Translates 100% JSON (Sem Banco de Dados)**: dicionários residem em `config/locales/*.json` carregados em memória pelo `TranslationService` (lookup `O(1)` de altíssima performance).
   - **Documentação Viva**: toda rota REST do backend é registrada no Swagger (`/docs`).

3. **PostgreSQL 100% Numérico (`BIGSERIAL` + `BIGINT` Epoch ms), PK/FK & Isolamento**:
   - **Lógica de Banco isolada em `Repositories`**: nenhuma query SQL ou operação Drizzle pode existir em `Controllers`, `Services` ou no `frontend/`.
   - **IDs Crescentes (`1, 2, 3...`) & Timestamps Epoch ms**: todas as tabelas (`users`, `users_sessions`, `roles`, `user_roles`, `role_history`, `regions`, `categories`, `pins`, `pin_videos`, `pin_submissions`, `user_checklists`, `cheat_codes`, `log_errors`) usam `BIGSERIAL PRIMARY KEY` (`mode: 'number'`) e timestamps numéricos `BIGINT` (`Date.now()`).
   - **Integridade Referencial (PK/FK) Obrigatória**: toda relação declara explicitamente `REFERENCES ... ON DELETE CASCADE | RESTRICT | SET NULL`. `@username` e `email` possuem unicidade case-insensitive (`LOWER(...)`).
   - **Transações Atômicas & ErrorAuditor**: mutações multi-tabela executam em `BEGIN/COMMIT/ROLLBACK`. Falhas 500 gravam incidente em `log_errors` via `ErrorAuditor` (com trava anti-recursão e fallback FK `23503`).

4. **Redis (`gta6maps:*`)**:
   - Prefixo obrigatório `gta6maps:*`, TTL obrigatório, timestamps numéricos (`Date.now()`), **circuit breaker não-bloqueante** (queda do Redis cai em fallback gracioso para PostgreSQL/`ConfigRegistry`), invalidação via `SCAN + PIPELINE DEL` (**nunca `KEYS *`**) e rate limiting por janela deslizante.

5. **Algoritmos Precisos & Testados**:
   - Matemática espacial 2D (`CoordinateUtils`), filtragem bounding box, otimizador de rota (*Nearest-Neighbor + 2-opt*), união idempotente de checklists e parsing determinístico vivem em `domain/algorithms/` com testes unitários.

6. **Escalabilidade, Segurança, Performance & Responsividade (Mobile + Desktop)**:
   - `bcryptjs` (salt 12), Helmet, CORS configurado, `@fastify/rate-limit`, sanitização/whitelist e bind loopback (`127.0.0.1`) para Postgres e Redis na VPS.
   - Frontend 100% responsivo (mobile-first "segunda tela" + desktop), WebGL2 MapLibre (`symbol` layer + Sprite Atlas, nunca DOM `Marker`) e vídeos em Lazy Facade.

7. **Zero Hardcoding (100% Configurável via `config/*.config.json`)**:
   - Textos/SEO, assets/ícones/sprites, camadas de mapa, regiões, categorias, cargos (`roles.config.json`), provedores de vídeo, ENUMs e traduções (`config/locales/*.json`) são externos e validados via Zod.

8. **Isolamento Front-End / Back-End & Branches Independentes**:
   - `frontend/` comunica exclusivamente via REST (`HttpClient`), **jamais** importa Postgres ou Redis.
   - Branches `backend` (`3401`) e `frontend` (`3400`) realizam builds e deploys independentes (`--no-deps`), além da branch integrada `main`.
