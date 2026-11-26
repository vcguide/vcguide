# Quality, Security & Constitution Checklist: <FEATURE_TITLE>

- **Feature Slug:** `<NNN-feature-slug>`
- **Spec:** `./spec.md` | **Plan:** `./plan.md` | **Tasks:** `./tasks.md`

---

## 1. Arquitetura POO, SOLID & Contratos
- [ ] Back-end mantém isolamento estrito `Controller -> Service -> Repository -> Domain/Algorithms -> Infrastructure`.
- [ ] Nenhuma query SQL/Drizzle foi colocada em `Controllers`, `Services` ou `frontend/`.
- [ ] Front-end consome exclusivamente via classes POO em `frontend/src/services/api/`.
- [ ] Rotas privadas protegidas por `AuthGuard` e permissões RBAC verificadas.
- [ ] Erros retornam RFC 9457 (`application/problem+json`) com `messageKey` e `incidentId`.

## 2. Banco de Dados PostgreSQL & Redis
- [ ] Novas tabelas/colunas utilizam `BIGSERIAL` (`mode: "number"`) e timestamps `BIGINT` epoch ms (`Date.now()`).
- [ ] Todas as FKs declaram explicitamente `ON DELETE CASCADE | RESTRICT | SET NULL`.
- [ ] Chaves Redis utilizam namespace `gta6maps:*`, TTL obrigatório e fallback seguro se circuit breaker abrir.
- [ ] Invalidação Redis usa `SCAN + PIPELINE DEL` ou chaves explícitas (zero `KEYS *`).

## 3. Config, Assets & Traduções (PT-BR / EN-US)
- [ ] Zero hardcoding de categorias, regiões, preços, limites ou assets no código TSX/TS.
- [ ] Paridade de 100% entre `config/locales/pt-BR.json` e `config/locales/en-US.json`.
- [ ] Dados voltados ao jogador em PT-BR por padrão, mantendo campos EN-US íntegros.
- [ ] `npm --prefix frontend run validate:assets` aprovado.

## 4. Segurança, LGPD, SEO & Acessibilidade
- [ ] Dados sensíveis (`password_hash`, tokens, sessões) nunca vazam em respostas públicas ou `gta6maps_grafana_ro`.
- [ ] Telemetria respeita consentimento LGPD (`gta6maps-consent-v1`).
- [ ] Nenhum link de mídia/imagem sem `SafeUrlValidator` ou renderização HTML insegura.
- [ ] Páginas públicas novas incluem `metadata`, `alternates.canonical`, `sitemap.ts` e `llms.txt` (quando aplicável).

## 5. Verificação Final Obrigatória
- [ ] `npm --prefix backend run lint && typecheck && test && build` — OK
- [ ] `npm --prefix frontend run validate:assets && lint && typecheck && test && build` — OK
- [ ] `main`, `backend` e `frontend` sincronizadas no GitHub.
