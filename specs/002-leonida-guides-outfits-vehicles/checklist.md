# Verification Checklist: 002 — Lojinhas, Roupas & Outfits, Veículos e Guias de Easter Eggs

## 1. Integridade Arquitetural & Constituição
- [x] Zero hardcoding de slots, personagens, classes de veículo, métodos de obtenção ou categorias de easter egg (tudo via `config/*.config.json` + Zod).
- [x] Todos os pin slugs referenciados nos arquivos de configuração existem em `config/pins.seed.json`.
- [x] Paridade 100% entre `backend/src/infrastructure/database/schema.sql` e `backend/src/infrastructure/database/schema.ts` (IDs `BIGSERIAL`, timestamps `BIGINT` epoch ms, FKs explícitas).
- [x] Nenhuma query SQL ou import de Drizzle/Redis no `frontend/` ou em `Controllers`/`Services`.
- [x] CacheKeys segue estritamente `gta6maps:*` com TTL e sem `KEYS *`.
- [x] `/v1/me/export` inclui os novos registros pessoais conforme LGPD Art. 18.
- [x] Paridade exata 1:1 de chaves entre `config/locales/pt-BR.json` e `config/locales/en-US.json`.

## 2. Gates por Wave
- [x] **Wave 1 Gate**: `validate:assets`, paridade `pt-BR`/`en-US`, backend `lint && typecheck && test && build`, frontend `lint && typecheck && test && build`.
- [x] **Wave 2 Gate**: Suíte backend completa + validação Swagger/RFC 9457.
- [ ] **Wave 3 Gate**: Testes frontend + checagem responsiva `PinDrawer`.
- [ ] **Wave 4 Gate**: Build SSR Next.js de `/outfits`, `/veiculos` e `/easter-eggs`.
- [ ] **Wave 5 Gate**: Playwright E2E + revisão final completa.
