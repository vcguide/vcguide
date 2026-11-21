---
name: gta6maps-maplibre
description: Guia de engenharia para o motor de mapa WebGL MapLibre GL JS v6 no Next.js 16 (ESM-only, setWorkerUrl, CRS planar/identity, GPU Sprite Atlas, setFeatureState e UX mobile-first).
---

# MapLibre GL JS v6 + Next.js 16 — Guia Canônico do GTA6Maps Brasil

Este guia consolida as regras obrigatórias para renderizar milhares de marcadores (2.500 a 10.000+ pins) a **60fps no mobile e desktop** usando **MapLibre GL JS v6** dentro do **Next.js 16 (App Router + Turbopack)**.

---

## 1. Regras Críticas de Integração (v6 + Next.js 16)

1. **Client-Only Obrigatório**:
   - MapLibre v6 usa WebGL2 e APIs do navegador (`window`, Web Workers). Todo componente que instancia o mapa DEVE usar `'use client'` e ser importado em páginas/shells com `next/dynamic(() => import(...), { ssr: false })`.
2. **ESM-Only (Sem Default Export)**:
   - `maplibre-gl` v6 removeu UMD/CJS/default export. Use sempre named imports (`import { Map, NavigationControl, setWorkerUrl, addProjection } from 'maplibre-gl'`) e importe o CSS (`import 'maplibre-gl/dist/maplibre-gl.css'`).
3. **Configuração do Web Worker no Turbopack/Webpack**:
   - Configure o worker antes de instanciar `new Map(...)` para evitar falhas de bundling no Next.js 16:
   ```ts
   setWorkerUrl(
     new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString()
   );
   ```
   *(Como alternativa caso o bundler altere o asset, copie `node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs` para `public/` e aponte `setWorkerUrl('/maplibre-gl-worker.mjs')`.)*

---

## 2. Sistema de Coordenadas Planar (Mapa Fictício de Leonida)

- **Nunca trate coordenadas do mapa do GTA 6 como GPS real sem projection planar.**
- O MapLibre v6.15+ suporta `projection: { type: 'identity' }` (que limita o tile `0/0/0` estritamente ao intervalo `[-90, 90]` nos eixos X/Y) ou `addProjection(...)` para um CRS planar customizado alinhado ao `tileMatrixSet` dos tiles `{z}/{x}/{y}.webp`.
- Desabilite rotação acidental no mobile se o mapa 2D exigir orientação fixa (`dragRotate: false`, `touchPitch: false`) para facilitar leitura rápida como segunda tela no celular.

---

## 3. Performance de 2.500–10.000+ Pins a 60fps

1. **NUNCA use `new Marker()` (DOM) para a camada principal de pins**:
   - Milhares de elementos DOM travam smartphones intermediários no Brasil.
   - Use uma única fonte **GeoJSON (`type: 'geojson'`)** + camada **`symbol`** renderizada na GPU com **Sprite Atlas 2x HiDPI** (`sprite@2x.png` + `sprite@2x.json`).
2. **ID Numérico Obrigatório para `setFeatureState()`**:
   - Toda feature do GeoJSON DEVE possuir `id` numérico no nível raiz (`BIGSERIAL` do Postgres).
   - Para marcar/desmarcar itens encontrados com opacidade instantânea (<1ms sem reconstruir o GeoJSON):
     ```ts
     map.setFeatureState({ source: 'pins', id: pinId }, { found: true });
     ```
   - Combine com expressão `icon-opacity: ['case', ['boolean', ['feature-state', 'found'], false], 0.32, 1]` e filtros declarativos (`map.setFilter(...)`) para alternar categorias instantaneamente.
3. **Legibilidade e Clustering**:
   - Use `icon-allow-overlap: false` ou clustering progressivo em zooms baixos (`z <= 2`) para evitar poluição visual em telas de 390px, liberando todos os pins individuais ao dar zoom em bairros como Vice Beach ou Port Gellhorn.
4. **Tiles Estáticos**:
   - Gere pirâmide de tiles WebP (`256x256` ou `512x512`) com `sharp`/`libvips`, sirva via CDN/Cloudflare com `Cache-Control: public, max-age=31536000, immutable`.

---

## 4. UX Mobile-First + Vídeos Lazy Facade

- **Desktop**: painel lateral esquerdo flutuante retrátil (busca, filtros por categoria com contador `encontrados / total`, botão Mostrar/Ocultar tudo, toggle Ocultar encontrados) + painel lateral/modal de detalhes ao clicar no pin.
- **Mobile**: barra de busca compacta no topo + chips rápidos + **Bottom Sheet** (Gaveta inferior com snap points: peek do título/botão "Marcar encontrado" → expansão com **vídeo tutorial**, texto de rota, coordenadas e crédito ao criador).
- **Vídeos sem bloquear o mapa**: nunca monte `<iframe>` de YouTube/TikTok/Reels antes de o usuário abrir o pin e clicar no player (padrão Lazy Facade).
