---
name: gta6maps-redis
description: Guia canônico de cache, rate limiting, namespaces (gta6maps:*), circuit breaker não-bloqueante e invalidação segura no Redis 7+ (ioredis v6) para o backend do GTA6Maps Brasil.
---

# Redis — Guia Canônico de Cache & Resiliência do GTA6Maps Brasil

Este guia define as regras de chaves, TTLs, serialização, circuit breaker e proteção contra spam usando **Redis 7** (`redis:7-alpine`) e **`ioredis` v6+** na classe **`RedisCacheService`** (`backend/src/infrastructure/cache/RedisCacheService.ts`).

---

## 1. Infraestrutura & Topologia de Portas (VPS Compartilhada)

- **Host VPS / Ryzen**: compartilha **KowaMC/panel** (`6379`) e **Cofrinho** (`6380`).
- **Mapeamento Docker do GTA6Maps**: **`"127.0.0.1:6381:6379"`** (Porta padrão: `6379:6379`).
  - Evita conflito com `db_redis` (`6379`) e `cofrinho-redis` (`6380`).
  - Bind estrito em `127.0.0.1` + `--requirepass` + `--maxmemory 256mb --maxmemory-policy allkeys-lru --appendonly no`.
- **Acesso Restrito ao Backend**: apenas `gta6maps-backend` acessa `redis:6379` na rede `gta6maps_network`. O `frontend/` não acessa o Redis diretamente.

---

## 2. Princípios Inegociáveis

1. **Namespace Estrito (`gta6maps:*`)**: toda chave começa com `gta6maps:`.
2. **Timestamps Numéricos (`Date.now()`)**: apenas epoch ms numéricos, nunca ISO-8601.
3. **Circuit Breaker Não-Bloqueante**:
   - Indisponibilidade do Redis nunca derruba a API Fastify. `RedisCacheService` usa `lazyConnect: true`, `maxRetriesPerRequest: 1`, `enableOfflineQueue: false`, `connectTimeout: 2000`, cooldown de 15s e fallback gracioso para Postgres/`ConfigRegistry`.
4. **Proibido `KEYS *`**: use exclusivamente `SCAN` (`MATCH`, `COUNT 100`) + `pipeline.del(...)`.
5. **TTL Obrigatório**: toda chave volátil define `EX` explícito.

---

## 3. Topologia Canônica de Chaves

| Padrão de Chave | Tipo | TTL | Finalidade |
| :--- | :--- | :---: | :--- |
| `gta6maps:public:config` | String (JSON) | 1 h | Payload consolidado de `config/*.config.json` |
| `gta6maps:public:enums` | String (JSON) | 1 h | Contratos públicos de ENUMs |
| `gta6maps:public:assets` | String (JSON) | 1 h | Catálogo dinâmico de sprites, logos e ícones |
| `gta6maps:pins:published:v4` | String (JSON) | 10 min | Índice compacto GeoJSON de pinos publicados |
| `gta6maps:pin:<slug>` | String (JSON) | 30 min | Detalhes completos + vídeos de um pino |
| `gta6maps:ratelimit:<ip>:<route>` | Integer (Lua `INCR` + `EXPIRE`) | 60 s | Janela deslizante atômica anti-spam em submissões e reports |
