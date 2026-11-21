---
trigger: always_on
description: Padrões arquiteturais e de engenharia obrigatórios do GTA6Maps Brasil (POO, SOLID, REST, API Pública/Privada, PostgreSQL PK/FK, Redis, Separação Lógica de Negócios vs Banco, Algoritmos Precisos, Zero Hardcoding JSON Config e Isolamento Front-End/Back-End).
---

# Padrões de Engenharia Obrigatórios — GTA6Maps Brasil

Estes requisitos são **inegociáveis** em todo código novo ou alterado no repositório (`backend/`, `frontend/`, `config/` e futuros clientes mobile):

1. **POO & SOLID em Todas as Camadas**:
   - **SRP**: Cada classe/módulo tem uma única responsabilidade (`Controller` apenas HTTP/validação Zod; `Service` apenas regras de negócio/orquestração; `Repository` apenas persistência SQL/Redis; `Domain/Algorithms` apenas lógica pura determinística).
   - **OCP & LSP**: Novos provedores de vídeo, camadas de mapa ou provedores de cache são estendidos via registro/configuração e interfaces sem quebrar contratos existentes.
   - **ISP & DIP**: Services dependem exclusivamente de interfaces (`IDatabaseClient`, `ICacheService`, `IConfigProvider`, `*Repository`) injetadas via construtor (`Dependency Injection`), nunca de instâncias concretas globais acopladas.

2. **API REST, Contratos Públicos vs Privados & RFC 9457**:
   - **API Pública (`/v1/public/*`)**: Rotas abertas sem autenticação para saúde/telemetria (`/v1/public/health`, `/v1/public/status`), configurações dinâmicas e ativos (`/v1/public/config`, `/v1/public/enums`, `/v1/public/assets`), leitura de pinos publicados, categorias, regiões e códigos de trapaça.
   - **API Privada (`/v1/*`)**: Rotas protegidas por sessão/Bearer token (sincronização de checklist do usuário, envio/edição autenticada, fila de moderação `/v1/admin/*`). Toda rota privada exige `AuthGuard` retornando `401 Unauthorized` quando não autenticado e `403 Forbidden` quando sem papel adequado.
   - **RFC 9457 Problem Details**: Todo erro HTTP (`4xx`/`5xx`) retorna `application/problem+json` com `type`, `title`, `status`, `detail`, `code`, `incidentId` e `timestamp`.
   - **Documentação Viva**: Toda rota REST do backend deve possuir schema Zod/OpenAPI registrado no Swagger (`/docs`).

3. **PostgreSQL com Chaves Primárias/Estrangeiras (PK/FK) e Separação de Banco**:
   - **Lógica de Banco isolada em `Repositories`**: Nenhuma query SQL ou operação Drizzle pode existir em `Controllers`, `Services` ou no `frontend/`.
   - **Integridade Referencial Obrigatória**: Toda tabela relacional declara explicitamente `PRIMARY KEY` e `FOREIGN KEY` (`REFERENCES ... ON DELETE CASCADE | RESTRICT | SET NULL`).
   - **Esquema Híbrido**: Tabelas nativas do Better Auth (`user`, `session`, `account`, `verification`) preservam `text` IDs + `timestamp`; todas as tabelas de domínio usam `BIGSERIAL` numérico (`mode: 'number'`) e timestamps numéricos `BIGINT` Unix epoch ms (`Date.now()`).
   - **Transações Atômicas & Auditoria**: Mutações multi-tabela rodam dentro de `BEGIN/COMMIT/ROLLBACK` (`db.transaction`). Exceções 500 gravam incidente em `log_errors` via `ErrorAuditor`.

4. **Redis (`gta6maps:*`)**:
   - Prefixo obrigatório `gta6maps:*`, TTL obrigatório em dados voláteis, timestamps numéricos (`Date.now()`), **circuit breaker não-bloqueante** (queda do Redis nunca derruba a API; cai em fallback para Postgres/Config), invalidação via `SCAN + PIPELINE DEL` (**nunca `KEYS *`**) e rate limiting por janela deslizante.

5. **Algoritmos Precisos & Testados**:
   - Cálculos espaciais 2D (normalização de coordenadas para projeção planar `identity` `[-90, 90]`, distância euclidiana, filtragem por bounding box, otimização de rotas de colecionáveis), união idempotente de checklist e parsing seguro de URLs de vídeo vivem em classes/módulos puros em `domain/algorithms/` com 100% de cobertura em testes unitários.

6. **Escalabilidade, Segurança, Performance & Responsividade (Mobile + Desktop)**:
   - Helmet, CORS restrito por origem configurada, rate limit, sanitização/whitelist estrita de provedores de vídeo e bind loopback (`127.0.0.1`) para PostgreSQL e Redis na VPS.
   - Frontend 100% responsivo (mobile-first "segunda tela" com Bottom Sheet + desktop com sidebar retrátil), renderização WebGL2 MapLibre (`symbol` layer + GPU sprite atlas, nunca DOM `Marker` para milhares de pinos) e vídeos em Lazy Facade.

7. **Zero Hardcoding (100% Configurável via `config/*.config.json`)**:
   - Textos institucionais/SEO, assets/ícones/sprites, camadas do mapa, regiões, categorias, cores de tema, provedores de vídeo e ENUMs residem nos arquivos JSON em `config/`, validados via Zod na inicialização e servidos via API Pública (`/v1/public/config`, `/v1/public/enums`, `/v1/public/assets`).

8. **Isolamento Front-End / Back-End & Branches Independentes**:
   - `frontend/` comunica-se exclusivamente via REST HTTP (`HttpClient`), **jamais** importa pacotes de banco (`pg`, `drizzle-orm`) ou Redis (`ioredis`).
   - Deploy e CI separados para branch `backend` (porta host `3401`) e branch `frontend` (porta host `3400`), garantindo que subir o backend não derrube o frontend e vice-versa, mantendo o backend pronto para futuros apps iOS/Android nativos.
