---
name: gta6maps-config
description: Guia do motor 100% configurável via JSON (config/*.config.json) para adicionar novos assets, ícones, regiões, categorias, camadas de mapa, temas e provedores de vídeo sem hardcoding no código.
---

# Motor de Configuração Dinâmica (`config/*.config.json`)

Nenhuma regra visual, catálogo de assets, texto institucional, região, categoria, camada de mapa, cor de tema ou provedor de vídeo deve ficar **hardcoded** no código-fonte de `backend/` ou `frontend/`.

---

## 1. Arquivos Canônicos em `config/`

| Arquivo | Finalidade |
| :--- | :--- |
| `config/app.config.json` | Identidade da marca, SEO PT-BR, feature flags, paginação, limites de rate-limit e cards da home |
| `config/map.config.json` | Projeção planar, bounds 2D, centro/zoom inicial, clustering e camadas de tiles (Satélite/Atlas/Estrada) |
| `config/assets.config.json` | Spritesheets, logos, fallback OG e catálogo extensível de ícones (`iconKey -> path/cor/label`) |
| `config/theme.config.json` | Gradientes Vice City, cores semânticas (editar=laranja, apagar=vermelho) e tokens de UI |
| `config/regions.config.json` | Regiões de Leonida (`slug`, `namePt`, `center`, `defaultZoom`, `sortOrder`) |
| `config/categories.config.json` | Categorias agrupadas em PT-BR (`groupKey`, `iconKey`, `colorHex`, `defaultVisible`) |
| `config/video-providers.config.json` | Provedores permitidos (YouTube/Shorts, TikTok, Reels), whitelist de hosts, regex e templates seguros |
| `config/enums.config.json` | ENUMs canônicos de domínio (status de pin, elevação, tipos de submissão, plataformas de cheats) |

---

## 2. Como Adicionar Novos Assets ou Funcionalidades sem Refatorar Código

1. **Novo ícone/asset no mapa**: adicione a entrada no dicionário `icons` em `config/assets.config.json` e referencie o `iconKey` em `config/categories.config.json`.
2. **Nova camada de tiles (ex.: Mapa Noturno)**: adicione um objeto em `tileLayers` no `config/map.config.json`.
3. **Novo provedor de vídeo**: adicione host/regex/template em `config/video-providers.config.json`.
4. **Validação Estrita**: `ConfigRegistry` (`backend/src/config/ConfigRegistry.ts`) valida todos os JSONs com **Zod** no boot e os expõe em cache via `/v1/public/config`, `/v1/public/enums` e `/v1/public/assets`.
5. **Volume Compartilhado em Produção**: `docker-compose.yml` monta `./config:/app/config:ro` nos containers `backend` e `frontend`.
