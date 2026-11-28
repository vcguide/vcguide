# Feature Specification: 002 — Lojinhas, Roupas & Outfits, Veículos e Guias de Easter Eggs de Leonida

**Feature Branch**: `002-leonida-guides-outfits-vehicles`  
**Created**: 2026-11-28  
**Status**: In Progress (Wave 1 Active)  
**Input**: Expansão interativa inspirada em referências da comunidade (GTAFits, WAiNK, trailers/spawns de GTA 6) integrada 100% ao mapa WebGL de Leonida & Vice City, backend Fastify/Drizzle/Redis e frontend Next.js 16.

---

## Contexto & Objetivos

Os jogadores já exploram milhares de pinos no mapa interativo de Leonida e sincronizam seu checklist pessoal. Esta feature transforma o mapa em uma central completa de exploração e comunidade com 3 novos pilares integrados aos pinos existentes do mapa (`config/pins.seed.json`):

1. **Lojinhas, Roupas & Outfits (`Fashion & Outfits`)**:
   - Lojas de roupas (`clothing`), calçados (`footwear`), salões (`salons`) e estúdios de tatuagem (`tattoos`) já existentes no mapa exibem seu catálogo próprio de peças (`store_items`) diretamente no drawer do pino.
   - Jogadores constroem, salvam, curtem e compartilham **Outfits completos** (Lucia Caminos, Jason Duval ou Unissex) com breakdown peça-por-peça, custo total estimado (`$ USD` in-game) e botão **"Traçar rota de compras no mapa"** reusando `RoutePlannerService`.
2. **Área de Veículos & Garagem (`Vehicles & Garage`)**:
   - Catálogo dedicado em `/veiculos` + seção no drawer para spawns de veículos únicos (`unique-vehicles`), oficinas (`mod-shops`) e garagens (`garages`).
   - Inclui métricas técnicas, indicação de compatibilidade com scanner **WAiNK** e exigência de **Key Cloner**, além de botão **"Na Minha Garagem"** sincronizado no PostgreSQL.
3. **Easter Eggs & Guias Passo a Passo (`Easter Eggs & Step-by-Step Guides`)**:
   - Catálogo dedicado em `/easter-eggs` + guia interativo no drawer de pinos `easter-eggs`, `oddities`, `real-world-references` e `underwater-discoveries`.
   - Exibe requisitos exatos (janela de horário in-game, clima, capítulo da história), toggle **anti-spoiler**, recompensa, passos ordenados (`easter_egg_steps`) com link para cada pino relacionado e sincronização individual de progresso por passo.

---

## User Scenarios & Testing

### User Story 1 — Explorar Catálogo de Lojinha no Mapa & Montar Outfits (P1)
- Ao clicar em um pino de loja (`clothing`, `footwear`, `salons`, `tattoos`), o drawer exibe a aba/seção **Catálogo da Loja** com filtro por personagem (`Lucia`, `Jason`, `Unissex`) e slot (`head`, `top`, `bottom`, `footwear`, etc.).
- Em `/outfits`, usuários podem navegar por outfits da comunidade, filtrar por personagem/estilo, curtir, salvar nos favoritos, copiar lista de peças ou publicar um novo outfit combinando peças das lojas (ou sugerindo novas peças autenticadas para moderação).
- Clicar em **"Traçar rota de compras"** envia os pinos únicos das lojas daquele outfit para o otimizador de rota do mapa (`/?route=...`).

### User Story 2 — Consultar Área de Veículos, Spawns & Garagem Pessoal (P1)
- Em `/veiculos`, usuários filtram veículos por classe (`super`, `sports`, `muscle`, `boat`, `motorcycle`, etc.), método de obtenção, compatibilidade `WAiNK` ou exigência de `Key Cloner`.
- Cada veículo lista seus spawns reais no mapa (`vehicle_locations`) e oficina recomendada (`mod-shops`). Usuários autenticados marcam **"Na Minha Garagem"** e veem progresso consolidado.

### User Story 3 — Seguir Guias Passo a Passo de Easter Eggs sem Spoilers Acidentais (P1)
- Em `/easter-eggs` e no drawer de pinos de mistério/easter egg, passos e descrições respeitam um switch **"Revelar Spoilers"** quando `spoilerWarning === true`.
- Usuários autenticados marcam passos individuais como concluídos; ao completar todos os passos de um guia vinculado a um pino, o backend sincroniza ou sugere conclusão com consistência transacional.

### User Story 4 — Moderação, LGPD Art. 18 & Resiliência de Infraestrutura (P2)
- Submissões de novas peças de loja, novos outfits ou novos passos de easter egg respeitam rate limiting Lua no Redis, proteção JWT + RBAC (`config/roles.config.json`) e auditoria.
- `/v1/me/export` (LGPD Art. 18) inclui outfits criados, outfits salvos, votos em outfits, veículos na garagem e progresso em easter eggs.

---

## Requisitos Funcionais & Arquiteturais Inegociáveis

- **Zero Hardcoding**: personagens, slots, lojas, classes de veículo, métodos de obtenção, categorias e dificuldades de easter egg e permissões RBAC residem exclusivamente em `config/fashion.config.json`, `config/vehicles.config.json`, `config/easter-eggs.config.json` e `config/roles.config.json` validados por Zod.
- **PostgreSQL 100% Numérico**: todas as 11 novas tabelas usam `BIGSERIAL` + `BIGINT` epoch ms (`Date.now()`) e PK/FK estritos (`ON DELETE CASCADE | RESTRICT | SET NULL`), mantidas com 100% de paridade entre `schema.sql` e `schema.ts`.
- **POO & SOLID**: separação estrita `Controller -> Service -> Repository -> Domain -> Infrastructure`. Frontend jamais acessa Postgres ou Redis diretamente.
- **Bilinguismo 100% JSON**: paridade 1:1 estrita entre `config/locales/pt-BR.json` e `config/locales/en-US.json`.
