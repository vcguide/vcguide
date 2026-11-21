---
name: gta6maps-postgres
description: Guia canônico de modelagem relacional com PK/FK estritos, Repository pattern, IDs BIGSERIAL, timestamps BIGINT epoch ms, busca PT-BR (unaccent + pg_trgm + tsvector) e auditoria de erros no PostgreSQL 16+ para o GTA6Maps Brasil.
---

# PostgreSQL — Guia Canônico do GTA6Maps Brasil

Este guia define as regras de modelagem relacional, integridade referencial (PK/FK), isolamento em `Repositories` e auditoria no **PostgreSQL 16+** (`postgres:16-alpine`) dentro de **`backend/`** (Fastify 5 + Drizzle ORM + `pg`).

---

## 1. Infraestrutura & Topologia de Portas (VPS Compartilhada)

- **Host VPS / Ryzen**: compartilha containers do **KowaMC/panel** (`5432`) e do **Cofrinho** (`5433`).
- **Mapeamento Docker do GTA6Maps**: **`"127.0.0.1:5434:5432"`** (Porta padrão: `5432:5432`).
  - Evita conflito com KowaMC (`5432`) e Cofrinho (`5433`).
  - Bind estrito em `127.0.0.1` impede exposição pública contornando firewall UFW.
- **Rede interna Docker (`gta6maps_network`)**: apenas o container `gta6maps-backend` conecta em `postgres:5432`. O `frontend/` **nunca** acessa o banco diretamente.

---

## 2. Separação Lógica de Negócios vs Banco & Integridade Referencial (PK/FK)

1. **Isolamento em Repositories**:
   - SQL e Drizzle ORM vivem **exclusivamente** em `backend/src/infrastructure/database/` e `backend/src/repositories/`.
   - Services (`backend/src/services/`) executam lógica de negócios consumindo interfaces `*Repository`.
2. **Chaves Primárias & Estrangeiras Obrigatórias**:
   - Toda relação entre tabelas declara explicitamente `REFERENCES ... ON DELETE CASCADE | RESTRICT | SET NULL`:
     - `pins.category_id -> categories(id) ON DELETE RESTRICT`
     - `pins.region_id -> regions(id) ON DELETE SET NULL`
     - `pin_videos.pin_id -> pins(id) ON DELETE CASCADE`
     - `user_checklists.user_id -> "user"(id) ON DELETE CASCADE` e `pin_id -> pins(id) ON DELETE CASCADE`
     - `pin_submissions.target_pin_id -> pins(id) ON DELETE SET NULL`
3. **Esquema Híbrido (Better Auth + Domínio)**:
   - Better Auth (`user`, `session`, `account`, `verification`) usa `text` IDs + `timestamp` nativos.
   - Tabelas de domínio usam `bigserial('id', { mode: 'number' }).primaryKey()` e timestamps numéricos `bigint(..., { mode: 'number' })` em Unix epoch ms (`Date.now()`).

---

## 3. Coordenadas 2D, Busca PT-BR (`unaccent` + `pg_trgm`) & Transações

- Armazene coordenadas planas `x DOUBLE PRECISION NOT NULL, y DOUBLE PRECISION NOT NULL` com índice composto `(status, category_id, region_id)` e `(x, y)`.
- Habilite `unaccent` e `pg_trgm` com índices GIN para buscas sem acento e tolerantes a erro de digitação em português.
- Toda escrita multi-tabela roda dentro de `db.transaction(...)` (`BEGIN`/`COMMIT`/`ROLLBACK`), e falhas 500 gravam incidente em `log_errors` via `ErrorAuditor`.
