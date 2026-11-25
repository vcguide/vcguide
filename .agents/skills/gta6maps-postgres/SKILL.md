---
name: gta6maps-postgres
description: Guia canônico de modelagem relacional 100% numérica (BIGSERIAL 1, 2, 3..., timestamps BIGINT epoch ms, PK/FK estritos, Repository pattern, users/sessions/roles, busca PT-BR e ErrorAuditor) no PostgreSQL 16+ para o GTA6Maps Brasil.
---

# PostgreSQL — Guia Canônico do GTA6Maps Brasil

Este guia define as regras de modelagem relacional, integridade referencial (PK/FK), isolamento em `Repositories` e auditoria no **PostgreSQL 16+** (`postgres:16.8-alpine`) dentro de **`backend/`** (Fastify 5 + Drizzle ORM + `pg`).

---

## 1. Infraestrutura & Topologia de Portas (VPS Compartilhada)

- **Host VPS / Ryzen**: compartilha containers do **KowaMC/panel** (`5432`) e do **Cofrinho** (`5433`).
- **Mapeamento Docker do GTA6Maps**: **`"127.0.0.1:5434:5432"`** (Porta padrão: `5432:5432`).
- **Acesso exclusivo pelo Back-End**: apenas `gta6maps-backend` acessa `postgres:5432` na rede `gta6maps_network`.

---

## 2. Convenção 100% Numérica (`BIGSERIAL` + `BIGINT` Epoch ms) & PK/FK

1. **IDs Numéricos Crescentes (`1, 2, 3...`) em TODAS as Tabelas**:
   - `roles`, `users`, `users_sessions`, `users_preferences`, `user_oauth_accounts`, `user_roles`, `role_history`, `regions`, `categories`, `pins`, `pin_videos`, `pin_tips`, `pin_submissions`, `user_checklists`, `user_video_votes`, `user_tip_votes`, `cheat_codes`, `log_errors`, `api_request_logs` e `analytics_events` usam `bigserial('id', { mode: 'number' }).primaryKey()`.
   - `users.username` (`@`) e `users.email` (obrigatório) possuem índices únicos case-insensitive (`LOWER(username)` e `LOWER(email)`).
2. **Telemetria de Contas, Sessões & Cargos**:
   - `users` registra `first_login`, `last_login`, `first_ip`, `last_ip`, `registered_ip`, `ip_history` (JSONB), `first_proxy`, `last_proxy`, `first_version`, `last_version`, `first_platform`, `last_platform`, `plan` (`free`, `vip`, `administration`), `status`, `last_session_id` (FK circular `fk_users_last_session`).
   - `users_sessions` registra `session_uuid` (para `jti` do JWT e chave Redis), `user_id`, `proxy_id`, `login_time`, `logout_time`, `duration` (`logout_time - login_time`), `status` (`active`, `expired`, `revoked`), `ip`, `version`, `platform`, `expires_at`.
   - `roles`, `user_roles` e `role_history` implementam RBAC extensível com pesos, prefixos e auditoria.
3. **Sem Tabela de Traduções no Banco**:
   - Traduções residem exclusivamente em `config/locales/*.json` (carregadas em memória pelo `TranslationService`), nunca em queries SQL.

---

## 3. Inicialização Automática, Busca PT-BR & `ErrorAuditor`

- `DatabaseInitializer` executa `schema.sql` idempotente (com `pgcrypto`, `unaccent`, `pg_trgm`) e faz seed de `roles`, `regions` e `categories` a partir de `config/*.config.json`.
- Mutações multi-tabela rodam dentro de `database.withTransaction(...)`.
- `ErrorAuditor` grava em `log_errors` com trava anti-recursão e fallback `user_id = null` em violação de FK (`23503`).
