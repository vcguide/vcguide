---
name: gta6maps-postgres
description: Guia canônico de modelagem relacional, IDs, timestamps, busca PT-BR (unaccent + pg_trgm + tsvector) e resiliência no PostgreSQL 16+ para o projeto GTA6Maps Brasil.
---

# PostgreSQL — Guia Canônico do GTA6Maps Brasil

Este guia define as regras de modelagem, indexação, transações e auditoria de erros no **PostgreSQL 16+** (`postgres:16-alpine`) para o ecossistema **GTA6Maps Brasil** (Next.js 16 Standalone + Drizzle ORM + `pg`).

---

## 1. Infraestrutura & Topologia de Portas (VPS Compartilhada)

- **Host VPS / Ryzen**: o servidor compartilha containers do **KowaMC/panel** (`5432`) e do **Cofrinho** (`5433`).
- **Mapeamento Docker do GTA6Maps**: **`"127.0.0.1:5434:5432"`** (Porta padrão: `5432:5432`).
  - Motivo 1: evita colisão de portas com KowaMC (`5432`) e Cofrinho (`5433`).
  - Motivo 2: bind estrito em `127.0.0.1` impede exposição pública do banco na internet contornando regras UFW.
- **Rede interna Docker (`gta6maps_network`)**: o container `gta6maps-web` conecta-se diretamente em `postgres:5432`.

---

## 2. Esquema Híbrido (Better Auth + Convenções de Domínio)

1. **Tabelas de Autenticação (Better Auth Nativo)**:
   - As 4 tabelas gerenciadas pelo Better Auth (`user`, `session`, `account`, `verification`) mantêm seus tipos padrão (`text` IDs + `timestamp`), garantindo 100% de compatibilidade com `@better-auth/drizzle-adapter`, CLI e plugin `admin`.
2. **Tabelas de Domínio (Padrão Cofrinho)**:
   - Todas as tabelas de negócio (`regions`, `categories`, `pins`, `pin_videos`, `pin_submissions`, `user_checklists`, `cheat_codes`, `log_errors`) DEVEM usar:
     - **Chave Primária Incremental**: `bigserial('id', { mode: 'number' }).primaryKey()` (`1, 2, 3...`), garantindo IDs compactos compatíveis com `setFeatureState()` do MapLibre GL JS e JSON sem erro de serialização de `BigInt`.
     - **Timestamps Numéricos (Epoch ms)**: `bigint('created_at', { mode: 'number' }).notNull()` com valores de `Date.now()` no TypeScript e `(extract(epoch from now()) * 1000)::bigint` no SQL.
     - **Referência ao Usuário**: `user_id TEXT REFERENCES "user"(id) ON DELETE CASCADE` (ou `SET NULL` quando preservar autoria/auditoria).

---

## 3. Coordenadas 2D do Mapa & Busca em Português (PT-BR)

1. **Sem PostGIS desnecessário**:
   - O mapa de Leonida opera em plano 2D customizado (CRS planar). Armazene `x DOUBLE PRECISION NOT NULL` e `y DOUBLE PRECISION NOT NULL` com índice B-Tree composto `(status, category_id, region_id)` e `(x, y)`.
2. **Busca Full-Text e Tolerante a Acentos/Erros (`unaccent` + `pg_trgm`)**:
   - Habilite `CREATE EXTENSION IF NOT EXISTS unaccent;` e `CREATE EXTENSION IF NOT EXISTS pg_trgm;` na migração inicial.
   - Indexe títulos, descrições e aliases em PT-BR com `GIN` (`gin_trgm_ops` e `tsvector` com dicionário `'portuguese'` + `unaccent`), garantindo que buscas como `"pulo unico"` ou `"codigo arma"` encontrem `"Pulo Único"` e `"Código de Arma"`.

---

## 4. Segurança, Pooling e Auditoria de Erros (`log_errors`)

- **Parametrização Obrigatória**: use sempre queries tipadas do Drizzle ORM (`eq`, `and`, `sql` parametrizado). Nunca interpole strings do usuário em SQL bruto.
- **Singleton de Pool**: em `src/server/db/index.ts`, mantenha o `pg.Pool` em `globalThis` durante desenvolvimento (evitando esgotamento de conexões por HMR do Next.js) e configure `max: 15`, `idleTimeoutMillis: 30000`, `connectionTimeoutMillis: 3000`.
- **Auditoria de Incidentes (`log_errors`)**: falhas inesperadas 500 devem gravar `incident_id` UUID, `code`, `message`, `error_trace` e `context_data` JSONB na tabela `log_errors` antes de responder ao cliente com Payload de Erro estruturado.
- **Transações Atômicas**: aprovações de submissões da comunidade (criar pin + vídeo + marcar submissão como aprovada + pontuar contribuidor) e merge de checklist anônimo para nuvem devem rodar dentro de `db.transaction(async (tx) => { ... })`.
