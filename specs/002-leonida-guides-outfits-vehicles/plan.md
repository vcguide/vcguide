# Implementation Plan: 002 — Lojinhas, Roupas & Outfits, Veículos e Guias de Easter Eggs de Leonida

**Branch**: `002-leonida-guides-outfits-vehicles` | **Date**: 2026-11-28 | **Spec**: [spec.md](./spec.md)

## Architectural Approach

Seguindo integralmente a Constituição (`.specify/memory/constitution.md`) e os padrões de engenharia (`AGENTS.md`):

1. **Config-Driven First (Wave 1)**:
   - Novos arquivos JSON validados via Zod no `ConfigRegistry` e lidos no SSR pelo `LocalConfigLoader`:
     - `config/fashion.config.json`
     - `config/vehicles.config.json`
     - `config/easter-eggs.config.json`
   - Extensão de `config/roles.config.json` com permissões granulares: `fashion:submit_item`, `fashion:moderate`, `outfits:create`, `outfits:vote`, `outfits:moderate`, `vehicles:track`, `vehicles:moderate`, `easter_eggs:track`, `easter_eggs:submit_step`, `easter_eggs:moderate`.
   - Todas as referências iniciais (`pinSlug`, `storePinSlug`, `recommendedModShopPinSlug`) são verificadas contra `config/pins.seed.json` em teste unitário automatizado.

2. **Database & Cache Layer (Wave 1)**:
   - 11 novas tabelas numéricas (`BIGSERIAL` + `BIGINT` epoch ms) em `schema.sql` e `schema.ts`:
     - Fashion: `store_items`, `outfits`, `outfit_items`, `user_saved_outfits`, `user_outfit_votes`
     - Vehicles: `vehicles`, `vehicle_locations`, `user_garage_vehicles`
     - Easter Eggs: `easter_egg_guides`, `easter_egg_steps`, `user_easter_egg_progress`
   - Seed idempotente transacional no `DatabaseInitializer.seedFromConfigs()`.
   - Chaves Redis em `CacheKeys.ts` com namespace `gta6maps:*`, TTL obrigatório e invalidação `SCAN + PIPELINE DEL` (sem `KEYS *`).
   - Extensão completa de `UserPersonalDataExport` (`UserRepository.ts`, `repositories.ts`, `inMemoryRepos.ts`) para LGPD Art. 18.

3. **Backend Services & REST API (Wave 2)**:
   - Novos interfaces + repositórios (`FashionRepository`, `VehicleRepository`, `EasterEggRepository`) + implementações In-Memory para testes unitários determinísticos.
   - Novos services com DI estrita (`FashionService`, `VehicleService`, `EasterEggService`) + helpers puros em `domain/algorithms/` (ex.: deduplicação de lojas em rota de shopping).
   - Novos controllers públicos (`/v1/public/fashion/*`, `/v1/public/outfits/*`, `/v1/public/vehicles/*`, `/v1/public/easter-eggs/*`) e privados (`/v1/outfits/*`, `/v1/garage/*`, `/v1/easter-eggs/*`, `/v1/fashion/items`), registrados no Swagger (`/docs`) com RFC 9457 Problem Details e `SafeUrlValidator`.

4. **Frontend UI, Map Integration & Standalone Pages (Waves 3–4)**:
   - Clientes REST (`FashionApiService`, `VehicleApiService`, `EasterEggApiService`) e tipos em `frontend/src/types/`.
   - Integração contextual dentro do `PinDrawer` para lojas (`clothing`, `footwear`, `salons`, `tattoos`), veículos (`unique-vehicles`, `mod-shops`, `garages`) e mistérios (`easter-eggs`, `oddities`, `real-world-references`, `underwater-discoveries`).
   - Páginas dedicadas integradas ao `GtaTopBar` e ao design system Dark Leonida / Vice City:
     - `/outfits` (galeria GTAFits-style, filtros, construtor de outfit, likes/salvos, rota de compras no mapa)
     - `/veiculos` (catálogo técnico, badges WAiNK & Key Cloner, spawns, garagem)
     - `/easter-eggs` (guias com anti-spoiler, filtros por clima/hora/dificuldade, checklist passo a passo)

5. **QA, Playwright E2E, i18n Parity & Observability (Wave 5)**:
   - Testes unitários Vitest no backend e frontend, testes E2E Playwright para as novas rotas e fluxos de mapa, revisão completa de traduções `pt-BR.json` ↔ `en-US.json` (paridade 1:1) e verificação total de build/lint/typecheck/assets.

---

## Rollout Waves

- **Wave 1 (`T001`–`T008`)**: SDD Formalization, Configs JSON, Zod Schemas, Database Schema & Seeds, CacheKeys, LGPD Art. 18, Base Locales & Config Cross-Ref Tests.
- **Wave 2 (`T009`–`T016`)**: Backend Repositories, Domain Helpers, Services, REST Controllers, Swagger & Backend Unit/Integration Tests.
- **Wave 3 (`T017`–`T023`)**: Frontend API Clients, PinDrawer Extensions (Lojas, Veículos, Easter Eggs) & Shopping Route Integration.
- **Wave 4 (`T024`–`T030`)**: Dedicated Pages (`/outfits`, `/veiculos`, `/easter-eggs`), Navigation (`GtaTopBar`, `MobileBottomBar`), Outfit Builder & Spoiler Controls.
- **Wave 5 (`T031`–`T036`)**: Complete i18n Coverage, Admin Moderation Integration, Playwright E2E Tests, Documentation & Full Gate Verification.
