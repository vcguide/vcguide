---
name: gta6maps-config
description: Guia do motor 100% configurável via JSON (config/*.config.json e config/locales/*.json) para adicionar assets, idiomas, cargos, regiões, categorias, camadas de mapa, temas e provedores de vídeo sem hardcoding nem consultas extras ao banco.
---

# Motor de Configuração Dinâmica & Traduções JSON (`config/`)

Nenhuma regra visual, catálogo de assets, texto institucional, cargo padrão, região, categoria, camada de mapa, cor de tema, provedor de vídeo ou dicionário de tradução deve ficar **hardcoded** no código-fonte.

---

## 1. Arquivos Canônicos em `config/`

| Arquivo | Finalidade |
| :--- | :--- |
| `config/app.config.json` | Identidade da marca, SEO PT-BR, feature flags, paginação, limites de rate-limit e cards da home |
| `config/map.config.json` | Projeção planar, bounds 2D, centro/zoom inicial, clustering e camadas de tiles |
| `config/assets.config.json` | Sprites, logos, OG fallback, placeholders e catálogo de ícones (`frontend/scripts/validate-assets.mjs` valida existência física) |
| `config/theme.config.json` | Gradientes Vice City, cores semânticas e tokens de UI |
| `config/regions.config.json` | Regiões de Leonida (também semeadas em `regions` no boot) |
| `config/categories.config.json` | Categorias oficiais in-game agrupadas por temas em PT-BR e EN-US (semeadas em `categories` no boot) |
| `config/pins.seed.json` | Catálogo seed de pinos verificados in-game (com `gamePhotoUrl`, `realPhotoUrl`, coordenadas e vídeos) semeados em `pins` |
| `config/roles.config.json` | Cargos iniciais extensíveis (`member`, `vip`, `creator`, `cartographer`, `moderator`, `admin`, `owner`) semeados em `roles` |
| `config/video-providers.config.json` | Provedores de vídeo permitidos, whitelist de hosts e templates seguros |
| `config/enums.config.json` | ENUMs canônicos públicos de domínio (`user_plan`, `user_status`, `session_status`, `platform`, etc.) |
| `config/locales/*.json` | Traduções **100% em JSON** (`pt-BR.json`, `en-US.json`, etc.) — sem tabela no banco, lookup O(1) em memória |

---

## 2. Como Estender sem Alterar Código

1. **Novo idioma**: crie `config/locales/<codigo>.json` (ex.: `es-ES.json`) — o `TranslationService` descobre automaticamente na inicialização e expõe em `GET /v1/public/translations/:lang`.
2. **Novo ícone/asset**: adicione o SVG em `frontend/public/assets/icons/`, registre em `config/assets.config.json` e execute `npm run validate:assets`.
3. **Novo cargo padrão**: adicione em `config/roles.config.json` (ou crie dinamicamente via `POST /v1/admin/roles`).
