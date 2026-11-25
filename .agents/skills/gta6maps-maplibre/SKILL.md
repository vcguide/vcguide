---
name: gta6maps-maplibre
description: Guia de engenharia para o motor de mapa WebGL MapLibre GL JS v6 no frontend Next.js 16 alimentado por config/map.config.json e config/assets.config.json (ESM-only, setWorkerUrl, CRS planar, GPU Sprite Atlas, setFeatureState e UX mobile-first).
---

# MapLibre GL JS v6 + Next.js 16 — Guia Canônico do GTA6Maps Brasil

Este guia define as regras de renderização WebGL2 para **2.500 a 10.000+ pinos a 60fps** no **`frontend/`**, consumindo configurações de **`config/map.config.json`** e **`config/assets.config.json`** (via API Pública `/v1/public/config` e `/v1/public/assets`).

---

## 1. Regras Críticas de Integração (v6 + Next.js 16)

1. **Client-Only Obrigatório**: todo componente que instancia `maplibre-gl` usa `'use client'` e é carregado via `next/dynamic(..., { ssr: false })`.
2. **ESM-Only**: utilize sempre named imports (`import { Map, NavigationControl, setWorkerUrl, addProjection } from 'maplibre-gl'`) + `import 'maplibre-gl/dist/maplibre-gl.css'`.
3. **Web Worker no Turbopack**: configure `setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString())` (ou sirva em `/public/maplibre-gl-worker.mjs`) antes de instanciar `new Map(...)`.

---

## 2. Configuração Dinâmica & CRS Planar

- **Zero Hardcoding no Mapa**: `bounds`, `center`, `zoom`, `minZoom`, `maxZoom`, `tileLayers` e `spriteBaseUrl` vêm exclusivamente de `map.config.json` / `assets.config.json` (ou `/v1/public/config`).
- O backend normaliza coordenadas do jogo para o intervalo planar compatível com `projection: { type: 'identity' }` (`[-90, 90]`) ou `addProjection(...)` usando `CoordinateUtils`.

---

## 3. Performance WebGL2 (60fps Mobile & Desktop)

- **Nunca use `new Marker()` (DOM)** para a camada principal de pinos. Use 1 fonte **GeoJSON** + camada **`symbol`** + **Sprite Atlas 2x** gerado em `frontend/public/assets/sprites/leonida-v1@2x.png`/`.json` via `frontend/scripts/build-sprite-atlas.mjs` (carregado em 1 roundtrip por `AssetRegistry.registerMapBadgeImages` com fallback SVG/canvas).
- Use exclusivamente `Popup.setDOMContent(...)` com nós criados via `document.createElement` + `textContent` (proibido `setHTML` em dados de pinos).
- Proteja callbacks assíncronos de `map.on("load")` com `destroyed` flag no cleanup para evitar erros após unmount.
- Todo pino no GeoJSON possui **`id` numérico (`BIGSERIAL`)** no nível raiz para `map.setFeatureState({ source: 'pins', id }, { found: true })` (<1ms ao marcar encontrado sem recriar o GeoJSON).
- **Desambiguação em Zoom-Out**: em zoom afastado (`zoom < 4.4`), cliques em áreas densas usam `map.queryRenderedFeatures` em raio de `14px`, aproximam suavemente a câmera e abrem popup de escolha rápida quando há múltiplos ícones próximos.
- **UX Responsiva & Tecla `ESC`**: Barra superior esquerda fixa com botão de seta (`Minimizar` / `Filtros`) mantendo a busca sempre visível; tecla `ESC` fecha modais, fecha o `PinDetailDrawer` ou minimiza a sidebar.
- **Vídeos Lazy Facade & Fotos HD Editáveis**: nunca monte `<iframe>` antes do clique; fotos `GTA VI` (`gamePhotoUrl`) e `Flórida Real` (`realPhotoUrl`) são editáveis na UI (`Editar Foto HD`) e via JSON/REST.
