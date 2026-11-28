# REST API Contracts: 002 — Fashion, Vehicles & Easter Egg Guides

Todos os endpoints seguem o contrato RFC 9457 (`application/problem+json`) para erros e são documentados automaticamente no Swagger (`/docs`).

---

## 1. Rotas Públicas (`/v1/public/*`)

### Fashion & Outfits
- `GET /v1/public/fashion/config` — Metadados de personagens, slots e catálogo de lojas configuradas.
- `GET /v1/public/fashion/stores/:pinSlug/items` — Peças vendidas em uma loja específica do mapa (`?character=&slot=`).
- `GET /v1/public/outfits` — Lista paginada de outfits aprovados (`?character=&style=&q=&sort=popular|recent&limit=&offset=`).
- `GET /v1/public/outfits/:slug` — Detalhe completo do outfit + itens com seus respectivos `storePinSlug` para traçar rota no mapa.

### Vehicles
- `GET /v1/public/vehicles/config` — Classes e métodos de obtenção configurados.
- `GET /v1/public/vehicles` — Catálogo filtrável de veículos (`?class=&method=&keyCloner=&waink=&q=&limit=&offset=`).
- `GET /v1/public/vehicles/:slug` — Detalhes técnicos + lista de spawns (`vehicle_locations`) + oficina recomendada.
- `GET /v1/public/vehicles/by-pin/:pinSlug` — Veículos ligados a um pino de spawn ou mod shop do mapa.

### Easter Eggs & Guias
- `GET /v1/public/easter-eggs` — Lista de guias (`?category=&difficulty=&q=&limit=&offset=`).
- `GET /v1/public/easter-eggs/:slug` — Guia completo com requisitos (horário, clima, capítulo) e passos ordenados.
- `GET /v1/public/easter-eggs/by-pin/:pinSlug` — Guia associado a um pino do mapa.

---

## 2. Rotas Privadas (`AuthGuard` + RBAC)

### Outfits & Store Submissions
- `POST /v1/outfits` — Cria novo outfit (`outfits:create`) validando preços/slots/URLs com `SafeUrlValidator`.
- `POST /v1/outfits/:slug/vote` — Alterna curtida (`outfits:vote`).
- `PUT /v1/outfits/:slug/save` & `DELETE /v1/outfits/:slug/save` — Salva/remove dos favoritos do usuário.
- `GET /v1/me/outfits` — Outfits criados e salvos pelo usuário autenticado.
- `POST /v1/fashion/items` — Sugere nova peça de roupa para uma loja (`fashion:submit_item`), entra em fila de moderação (`pending`) ou aprovada se `fashion:moderate`.

### Garage
- `GET /v1/me/garage` — Lista IDs/detalhes de veículos marcados na garagem do usuário.
- `PUT /v1/garage/:vehicleId` & `DELETE /v1/garage/:vehicleId` — Marca ou remove veículo da garagem (`vehicles:track`).

### Easter Egg Progress & Contributions
- `GET /v1/me/easter-eggs` — Passos concluídos do usuário agrupados por guia.
- `PUT /v1/easter-eggs/:guideId/steps/:stepId` & `DELETE /v1/easter-eggs/:guideId/steps/:stepId` — Marca/desmarca passo (`easter_eggs:track`).
- `POST /v1/easter-eggs/:guideId/steps` — Sugere novo passo para o guia (`easter_eggs:submit_step`).

### LGPD Art. 18
- `GET /v1/me/export` — Estendido para exportar `createdOutfits`, `savedOutfitIds`, `outfitVotes`, `garageVehicleIds` e `easterEggProgress`.
