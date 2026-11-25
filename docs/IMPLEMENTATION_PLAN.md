# Plano de Implementação & Arquitetura Viva — GTA6Maps Brasil

> **Status Atual:** Em produção na VPS Ryzen (`https://gta6maps.198.89.99.42.sslip.io` Nginx + Front-End Web + Back-End REST & `https://grafana.gta6maps.198.89.99.42.sslip.io` Observabilidade) com catálogo completo em `config/pins.seed.json` e `config/categories.config.json`, Sprite Atlas 2x (`leonida-v1@2x.png`), fotos HD editáveis (`GTA VI` vs `Flórida Real`), barra fixa minimizável, suporte a tecla `ESC` e desambiguação inteligente em *zoom-out*.

---

## 1. Catálogo In-Game (`config/pins.seed.json` & `config/categories.config.json`)

Seguindo rigorosamente a curadoria in-game do `gta6gps.com` (sem pontos especulativos fora do jogo):
- **8 Grupos em `config/categories.config.json`**:
  1. `Comida e Bebida` (`bars`, `street-food`, `cafes`, `fast-food`, `liquor-stores`, `convenience-stores`)
  2. `Lojas` (`clothing`, `footwear`, `electronics`, `salons`, `tattoos`, `ammu-nation`)
  3. `Carros e Dinheiro` (`gas-stations`, `pay-n-spray`, `mod-shops`, `car-washes`, `ev-chargers`, `garages`, `vehicle-rentals`, `atms`)
  4. `Transporte` (`train-stations`, `bus-stops`, `ferry-terminals`)
  5. `Crimes e Trabalhos` (`smash-n-grabs`, `gang-operations`, `bank-jobs`, `payday-loans`, `kitty-litter-labs`, `vehicle-thefts`, `safes`, `delivery-points`, `randys-wish-list`, `robbery-tips`)
  6. `Atividades e Missões` (`main-missions`, `optional-missions`, `side-missions`, `random-events`, `safehouses`, `races`, `stunt-jumps`, `aerial-stunts`, `base-jumps`, `shooting-ranges`, `drone-trials`, `gyms`, `golf`, `hunting`, `fishing`, `strip-clubs`, `arcade-games`, `pool-tables`, `basketball-hoops`)
  7. `Colecionáveis` (`collectible-cards`, `unique-vehicles`, `weapon-variants`, `kenton-sets`, `oddities`, `landmarks`, `magazines`, `sculptures`, `books`, `playlists`, `murals`, `missing-tourists`, `meteorites`, `flamingos`, `underwater-discoveries`, `easter-eggs`)
  8. `Referências do Mapa` (`real-world-references`, `map-notes`, `misc-map-pins`)
- **Coletáveis e Atividades no Mar**: inclui todos os pontos marítimos nas Ilhas de Leonida e costa (`underwater-discoveries`, `aerial-stunts`, `fishing`, `ferry-terminals`).

---

## 2. Fotos HD Editáveis (`gamePhotoUrl` & `realPhotoUrl`)

Cada pino possui suporte completo a imagens em alta resolução do jogo (`GTA VI`) e da vida real (`Flórida Real`):
1. **Edição via JSON**: `config/pins.seed.json` aceita `gamePhotoUrl`, `realPhotoUrl` e `screenshotUrl`.
2. **Edição via Interface (`PinDetailDrawer.tsx`)**: botão **`Editar Foto HD`** permite colar qualquer URL de imagem em alta resolução ou fazer upload direto do computador (Data URL), salvando instantaneamente no navegador (`useMapStore.customPinPhotos`) e, quando autenticado, persistindo no PostgreSQL (`pins.game_photo_url`, `pins.real_photo_url`) via `PATCH /v1/pins/:slug/media` com invalidação imediata do cache Redis (`gta6maps:pin:<slug>`).

---

## 3. UX do Mapa, Barra Fixa Minimizável, Atalho `ESC` & Clique em Zoom-Out

- **Barra de Navegação Fixa**: o topo do `MapSidebar.tsx` funciona como uma barra fixa com logo, seletor de idioma (`PT`/`EN`), botão de seta (`Minimizar` / `Filtros`), contador de progresso e campo de busca sempre visível mesmo quando minimizado.
- **Mapa Padrão Único**: utiliza exclusivamente o modelo padrão de Leonida (`satellite`), sem botões de troca de modelo nem pílula de atribuição no canto inferior direito.
- **Tecla `ESC`**: fecha modais (`SyncProgressDialog`, `AuthModal`), fecha a gaveta de detalhes do pino (`PinDetailDrawer`) ou minimiza o menu lateral.
- **Responsividade de Clique em Zoom-Out (`LeonidaMap.tsx`)**: ao clicar em uma região densa com zoom afastado (`zoom < 4.4`) onde múltiplos ícones estão próximos (raio de `14px`), o mapa aproxima suavemente a câmera e abre um popup de escolha rápida listando os locais daquele ponto.
