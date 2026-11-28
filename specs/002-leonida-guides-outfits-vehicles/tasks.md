# Tasks: 002 — Lojinhas, Roupas & Outfits, Veículos e Guias de Easter Eggs de Leonida

**Feature**: `002-leonida-guides-outfits-vehicles`  
**Total Tasks**: `T001`–`T036` (5 Waves)  
**Rule**: Marcar `[x]` apenas após execução real e verificação dos gates aplicáveis.

---

## Wave 1 — Fundação de Dados, Configuração & Schema (Data & Config Foundation)

- [ ] **T001** Formalizar especificações SDD em `specs/002-leonida-guides-outfits-vehicles/` (`spec.md`, `plan.md`, `data-model.md`, `contracts/rest-api-contracts.md`, `tasks.md`, `checklist.md`).
- [ ] **T002** Criar `config/fashion.config.json`, `config/vehicles.config.json` e `config/easter-eggs.config.json` com metadados e seeds ligados aos slugs reais de `config/pins.seed.json`, além de atualizar `config/roles.config.json` com permissões granulares (`fashion:*`, `outfits:*`, `vehicles:*`, `easter_eggs:*`).
- [ ] **T003** Adicionar schemas Zod em `backend/src/config/ConfigSchemas.ts`, interfaces em `backend/src/domain/interfaces/config.ts`, carregamento em `backend/src/config/ConfigRegistry.ts`, DTOs em `frontend/src/types/config.ts` e leitura em `frontend/src/services/api/LocalConfigLoader.ts`.
- [ ] **T004** Definir as 11 novas tabelas (`store_items`, `outfits`, `outfit_items`, `user_saved_outfits`, `user_outfit_votes`, `vehicles`, `vehicle_locations`, `user_garage_vehicles`, `easter_egg_guides`, `easter_egg_steps`, `user_easter_egg_progress`) com paridade 100% entre `backend/src/infrastructure/database/schema.sql` e `backend/src/infrastructure/database/schema.ts`.
- [ ] **T005** Implementar seed idempotente transacional para itens de lojas, outfits curados, veículos, spawns e guias/passos de easter eggs em `backend/src/infrastructure/database/DatabaseInitializer.ts`.
- [ ] **T006** Adicionar chaves e versionamento Redis (`fashion`, `outfits`, `vehicles`, `easterEggs`) em `backend/src/config/CacheKeys.ts`.
- [ ] **T007** Estender contrato e implementação LGPD Art. 18 (`UserPersonalDataExport`) em `backend/src/domain/interfaces/repositories.ts`, `backend/src/repositories/UserRepository.ts` e `backend/src/test-utils/inMemoryRepos.ts`.
- [ ] **T008** Adicionar traduções base 1:1 (`pt-BR.json` e `en-US.json`) e testes de validação cruzada entre configs/seeds e `config/pins.seed.json` em `backend/src/services/PublicCatalogService.test.ts`.

---

## Wave 2 — Repositórios, Serviços, Domínio & API REST Backend

- [ ] **T009** Criar interfaces de repositórios (`IFashionRepository`, `IVehicleRepository`, `IEasterEggRepository`) em `backend/src/domain/interfaces/repositories.ts`.
- [ ] **T010** Implementar `FashionRepository`, `VehicleRepository` e `EasterEggRepository` com Drizzle ORM + transações atômicas.
- [ ] **T011** Implementar repositórios In-Memory correspondentes em `backend/src/test-utils/inMemoryRepos.ts`.
- [ ] **T012** Adicionar algoritmos puros em `backend/src/domain/algorithms/` (ex.: deduplicação e ordenação de lojas de um outfit para rota de compras + cálculo de progresso).
- [ ] **T013** Implementar `FashionService`, `VehicleService` e `EasterEggService` (DI, `SafeUrlValidator`, invalidação `SCAN + PIPELINE DEL`, rate limiting).
- [ ] **T014** Implementar `FashionController`, `VehicleController` e `EasterEggController` registrados no Fastify e Swagger (`/docs`).
- [ ] **T015** Integrar novas rotas ao container de DI (`backend/src/app.ts`) e atualizar contagem esperada/testes de endpoints.
- [ ] **T016** Escrever suíte de testes unitários e de contrato para os 3 módulos (`FashionService.test.ts`, `VehicleService.test.ts`, `EasterEggService.test.ts`, `app.test.ts`).

---

## Wave 3 — Clientes REST & Integração no Mapa (`PinDrawer`)

- [ ] **T017** Criar DTOs completos e clientes REST (`FashionApiService`, `VehicleApiService`, `EasterEggApiService`) no `frontend/src/services/api/`.
- [ ] **T018** Criar seção contextual de **Catálogo da Loja** no `PinDrawer` para pinos `clothing`, `footwear`, `salons` e `tattoos`, com filtro por personagem/slot e sugestão de peça.
- [ ] **T019** Criar seção contextual de **Veículo & Mod Shop** no `PinDrawer` para pinos `unique-vehicles`, `mod-shops` e `garages`, com badges `WAiNK` / `Key Cloner` e toggle **"Na Minha Garagem"**.
- [ ] **T020** Criar seção contextual de **Guia Passo a Passo** no `PinDrawer` para pinos `easter-eggs`, `oddities`, `real-world-references` e `underwater-discoveries`, com switch anti-spoiler e passos sincronizados.
- [ ] **T021** Integrar ação **"Traçar rota de compras"** (de outfit ou seleção) ao `MapWorkspaceClient` / `RoutePlanner`.
- [ ] **T022** Atualizar telemetria LGPD-aware para registrar visualizações/uso de filtros sem dados pessoais sensíveis.
- [ ] **T023** Garantir zero regressions de responsividade mobile-first no `PinDrawer` e controles de mapa.

---

## Wave 4 — Páginas Dedicadas (`/outfits`, `/veiculos`, `/easter-eggs`) & Navegação

- [ ] **T024** Atualizar navegação principal (`GtaTopBar` e `MobileBottomBar`) para expor `/outfits`, `/veiculos` e `/easter-eggs`.
- [ ] **T025** Construir página `/outfits` (galeria estilo GTAFits, filtros por personagem/estilo, cards com peças, likes, salvos e rota no mapa).
- [ ] **T026** Construir modal/drawer de **Criador de Outfit** em `/outfits` permitindo combinar peças reais das lojas de Leonida.
- [ ] **T027** Construir página `/veiculos` (filtros por classe, método, WAiNK, Key Cloner, status da garagem pessoal e links diretos para o mapa).
- [ ] **T028** Construir página `/easter-eggs` (filtros por categoria, dificuldade, janela de horário/clima, anti-spoiler global/individual e progresso).
- [ ] **T029** Integrar visualização consolidada de salvos/garagem/guias no perfil do usuário (`/perfil`).
- [ ] **T030** Aplicar polimento visual alinhado ao tema Dark Leonida / Vice City + acessibilidade WCAG 2.2.

---

## Wave 5 — i18n 1:1, Moderação, Testes E2E & Gate Final

- [ ] **T031** Completar todas as chaves de tradução em `config/locales/pt-BR.json` e `config/locales/en-US.json` (paridade 1:1 estrita).
- [ ] **T032** Expor fila de moderação de itens de loja e passos sugeridos no painel administrativo (`/admin`).
- [ ] **T033** Escrever testes unitários Frontend (Vitest) para clientes API, hooks e algoritmos de filtro/progresso.
- [ ] **T034** Escrever testes E2E Playwright cobrindo `/outfits`, `/veiculos`, `/easter-eggs` e abertura contextual no mapa.
- [ ] **T035** Atualizar `docs/` e `specs/002-leonida-guides-outfits-vehicles/checklist.md` com resultados reais observados.
- [ ] **T036** Executar gate completo do Artigo VIII (`validate:assets`, paridade locales, lint, typecheck, test, build backend & frontend).
