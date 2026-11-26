# Implementation Tasks: <FEATURE_TITLE>

- **Feature Slug:** `<NNN-feature-slug>`
- **Plan:** `./plan.md`
- **Checklist:** `./checklist.md`

> Convenção SDD: `[P]` indica tarefas independentes que podem rodar em paralelo via subagentes sem conflito de arquivos. Marque `- [x]` apenas após validar a tarefa executada.

---

## Fase 1 — Configuração, Locales & Contratos
- [ ] `T001` [P] Atualizar schemas e arquivos em `config/*.config.json` (se aplicável).
- [ ] `T002` [P] Adicionar chaves bilíngues em `config/locales/pt-BR.json` e `config/locales/en-US.json` mantendo paridade 1:1.
- [ ] `T003` [P] Registrar contratos OpenAPI/JSON em `specs/<NNN-feature-slug>/contracts/`.

## Fase 2 — Domínio, PostgreSQL & Redis (Back-End Core)
- [ ] `T004` Atualizar interfaces SOLID em `backend/src/domain/interfaces/` e algoritmos puros em `backend/src/domain/algorithms/`.
- [ ] `T005` Atualizar `schema.ts` e `schema.sql` (`BIGSERIAL`, `BIGINT` epoch ms, FKs explícitas).
- [ ] `T006` Implementar métodos de persistência isolados nos `*Repository.ts`.

## Fase 3 — Services, Controllers & Rotas REST (Back-End API)
- [ ] `T007` Implementar orquestração e regras de negócio nos `*Service.ts` com DI via interfaces + invalidação Redis segura.
- [ ] `T008` Implementar validação Zod nos `*Controller.ts` e registrar rotas públicas/privadas com Swagger.
- [ ] `T009` Criar/atualizar testes unitários e de integração (`backend/src/**/*.test.ts`).

## Fase 4 — Front-End Next.js, POO API Client & UX
- [ ] `T010` [P] Atualizar tipos (`frontend/src/types/config.ts`) e classes POO em `frontend/src/services/api/`.
- [ ] `T011` Implementar componentes UI, hooks/stores e rotas App Router (`PT-BR` padrão + `EN-US` + mobile-first).
- [ ] `T012` [P] Atualizar testes unitários de front-end (`frontend/src/**/*.test.ts`).

## Fase 5 — Auditoria Final (`spec-auditor`), QA & Sync 3 Branches
- [ ] `T013` Executar `checklist.md` completo com `spec-auditor` (`code-review-and-quality`, `differential-review`, `accessibility`, `seo`).
- [ ] `T014` Rodar paridade de locales, `validate:assets`, `lint`, `typecheck`, `test` e `build` em back-end e front-end.
- [ ] `T015` Commit limpo na `main` e `git push origin main main:backend main:frontend`.
