---
name: gta6maps-redis
description: Guia canônico de cache, rate limiting, namespaces (gta6maps:*), circuit breaker não-bloqueante e invalidação segura no Redis 7+ (ioredis v6) para o GTA6Maps Brasil.
---

# Redis — Guia Canônico de Cache & Resiliência do GTA6Maps Brasil

Este guia define as regras de chaves, TTLs, serialização, circuit breaker e proteção contra spam usando **Redis 7** (`redis:7-alpine`) e **`ioredis` v6+** no **GTA6Maps Brasil**.

---

## 1. Infraestrutura & Topologia de Portas (VPS Compartilhada)

- **Host VPS / Ryzen**: compartilha **KowaMC/panel** (`6379`) e **Cofrinho** (`6380`).
- **Mapeamento Docker do GTA6Maps**: **`"127.0.0.1:6381:6379"`** (Porta padrão: `6379:6379`).
  - Motivo 1: evita conflito com `db_redis` (`6379`) e `cofrinho-redis` (`6380`).
  - Motivo 2: bind estrito em `127.0.0.1` + `--requirepass` + `--maxmemory 256mb --maxmemory-policy allkeys-lru --appendonly no` (cache puro sem inflar disco na VPS).
- **Rede interna Docker (`gta6maps_network`)**: `gta6maps-web` conecta-se via `redis://:${REDIS_PASSWORD}@redis:6379`.

---

## 2. Princípios Inegociáveis

1. **Namespace Estrito (`gta6maps:*`)**: toda chave deve iniciar com `gta6maps:`.
2. **Timestamps Numéricos (`Date.now()`)**: armazene datas apenas como epoch ms numéricos, nunca strings ISO-8601.
3. **Circuit Breaker Não-Bloqueante**:
   - Redis é camada de aceleração e rate-limit — **nunca** pode derrubar SSR, API ou mapa se ficar indisponível.
   - Configure `ioredis` com `lazyConnect: true`, `maxRetriesPerRequest: 1`, `enableOfflineQueue: false`, `connectTimeout: 2000`, `retryStrategy` finito e circuit breaker em memória com cooldown (ex.: 15s aberto após falhas consecutivas), caindo em fallback gracioso para o PostgreSQL.
4. **Proibido `KEYS *`**: iterações e invalidações em lote devem usar exclusivamente `SCAN` (`MATCH`, `COUNT 100`) + `pipeline.del(...)`.
5. **TTL Obrigatório**: chaves de cache, rate-limit e sessões devem sempre definir expiração explícita (`EX`).

---

## 3. Topologia Canônica de Chaves

| Padrão de Chave | Tipo | TTL | Finalidade |
| :--- | :--- | :---: | :--- |
| `gta6maps:pins:published:v1` | String (JSON/GeoJSON) | 10 min (ou invalidado no publish) | Índice compacto de pins publicados para o mapa WebGL |
| `gta6maps:pin:<slug>` | String (JSON) | 30 min | Detalhes completos do pin (descrição, vídeos, dicas, créditos) |
| `gta6maps:categories:v1` | String (JSON) | 1 h | Árvore de categorias, ícones e contagens |
| `gta6maps:regions:v1` | String (JSON) | 1 h | Regiões de Leonida e metadados SEO |
| `gta6maps:cheats:v1` | String (JSON) | 1 h | Lista de códigos de trapaça por plataforma |
| `gta6maps:leaderboard:contributors` | String (JSON) | 15 min | Ranking de contribuidores verificados |
| `gta6maps:ratelimit:<ip>:<route>` | Integer (`INCR` + `EXPIRE`) | 60 s | Proteção contra spam em submissões de pins/vídeos/reports |

---

## 4. Invalidação Síncrona de Cache

Ao aprovar/editar/remover um pin, vídeo ou categoria no painel de moderação:
1. Aguarde a confirmação da transação no PostgreSQL.
2. Invalide as chaves afetadas (`gta6maps:pins:published:v1`, `gta6maps:pin:<slug>`, `gta6maps:categories:v1`) e execute `revalidateTag(...)` do Next.js dentro de `try/catch` protegido pelo circuit breaker para nunca abortar uma escrita já confirmada no banco.
