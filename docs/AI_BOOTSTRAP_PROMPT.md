# Prompt Inicial de Contexto & Onboarding para IAs — GTA6Maps Brasil

> **Como usar:** Cole um dos blocos abaixo no início de qualquer nova conversa ou agente (Antigravity, Claude Code, Codex, Cursor, Gemini CLI) para que a IA domine imediatamente a arquitetura, as regras inegociáveis, a Constituição SDD (`github/spec-kit`), todas as skills e o estado atual do **GTA6Maps Brasil**.

---

## 1. Prompt Inicial Completo (Copiar e Colar em Novo Chat / Novo Agente)

```markdown
Você está assumindo a engenharia do projeto **GTA6Maps Brasil** (`/Users/lucas/Documents/Develop/gtamaps/gta6maps`), o mapa interativo brasileiro de **Grand Theft Auto VI (Leonida & Vice City)** em produção na VPS Ryzen (`198.89.99.42:3400` Front-End Web, `198.89.99.42:3401` Back-End REST + Swagger `/docs` e Grafana em `127.0.0.1:3402`).

Antes de propor planos, criar especificações ou editar código, leia obrigatoriamente:
1. `AGENTS.md` e `.agents/rules/engineering-standards.md` (Regras globais sempre ativas e inegociáveis)
2. `.specify/memory/constitution.md` (Constituição Suprema de Spec-Driven Development — Artigos I a VIII)
3. `docs/AI_BOOTSTRAP_PROMPT.md` e `docs/IMPLEMENTATION_PLAN.md`
4. As **7 skills customizadas** do projeto em `.agents/skills/`:
   - `.agents/skills/gta6maps-architecture/SKILL.md`
   - `.agents/skills/gta6maps-config/SKILL.md`
   - `.agents/skills/gta6maps-postgres/SKILL.md`
   - `.agents/skills/gta6maps-redis/SKILL.md`
   - `.agents/skills/gta6maps-maplibre/SKILL.md`
   - `.agents/skills/gta6maps-observability/SKILL.md`
   - `.agents/skills/spec-kit/SKILL.md` *(Fluxo SDD `specify -> clarify -> plan -> tasks -> checklist -> analyze -> implement` + subagentes `spec-writer`, `spec-architect`, `spec-auditor`, `spec-builder`)*

### Estado Atual em Produção
- **Catálogo 100% Traduzido PT-BR + Bilíngue EN-US**: 2.836 pinos em `config/pins.seed.json` e 76 categorias em `config/categories.config.json` com textos padrão em PT-BR (`titleEn`/`nameEn` preservados para quem alternar para EN-US), sincronizados no startup com PostgreSQL + invalidação imediata do cache Redis (`pins:*`, `catalog:*`, `cheats:*`).
- **Identidade Visual & Ícones 100% Originais**: 101 ícones vetoriais SVG em `frontend/public/assets/icons/*.svg` rasterizados com canal alfa transparente via `sharp` no Sprite Atlas 2x (`leonida-v1@2x.png`, v2.1.0 com cache-busting `?v=`).
- **Experiência & Comunidade**: Login 100% opcional (`SyncProgressDialog` com `merge` / `cloud_only` / `keep_local_only`), fotos HD editáveis (`GTA VI` vs `Flórida Real`), guias em vídeo Lazy Facade, rotas GPS pelas ruas (`RoadGraphRouter`), barra lateral minimizável + `ESC`, zoom-out inteligente com seletor de proximidade, dicas e moderação comunitária.
- **Conformidade Jurídica, Segurança & LGPD**:
  - Autoatendimento LGPD Art. 18 (`GET /v1/me/export` e `DELETE /v1/me`), histórico `ipHistory` limitado a 10 entradas e declaração de maioridade no cadastro.
  - GeoIP compatível com uso comercial (cabeçalhos Cloudflare + `get.geojs.io`, sem `ip-api.com`).
  - Páginas legais completas: `/creditos` (atribuição `CC BY 4.0` a `gtadb.org and all contributors`), `/dmca` (`Notice & Takedown`), `/privacidade`, `/termos`, `/cookies`, `/diretrizes` e `/sobre`.
  - Telemetria condicionada a consentimento LGPD (`gta6maps-consent-v1`) + Grafana com papel PostgreSQL somente-leitura `gta6maps_grafana_ro`.

### Requisitos Arquiteturais Inegociáveis
1. **POO & SOLID Estritos**: `Controller -> Service -> Repository -> Domain/Algorithms -> Infrastructure` com DI por interface (`IDatabaseClient`, `ICacheService`, `IConfigProvider`, `ITranslationService`, `*Repository`). O `frontend/` comunica apenas via classes POO REST e jamais acessa PostgreSQL ou Redis diretamente.
2. **API REST (`/v1/public/*` vs `/v1/*`) + RFC 9457 + Translates 100% JSON**: Erros em `application/problem+json` auditados em `log_errors` (`ErrorAuditor`), dicionários 100% JSON em `config/locales/{pt-BR,en-US}.json` (paridade obrigatória de chaves) e documentação no Swagger (`/docs`).
3. **PostgreSQL 16+ (`127.0.0.1:5434:5432`) 100% Numérico**: IDs `BIGSERIAL`, timestamps `BIGINT` epoch ms (`Date.now()`) e PK/FK explícitos (`ON DELETE CASCADE | RESTRICT | SET NULL`).
4. **Redis 7+ (`127.0.0.1:6381:6379`)**: Namespace `gta6maps:*`, TTL obrigatório, circuit breaker não-bloqueante e invalidação `SCAN + PIPELINE DEL` (proibido `KEYS *`).
5. **Zero Hardcoding & Branches Sincronizadas**: Tudo configurável em `config/*.config.json` (validado com Zod + `npm --prefix frontend run validate:assets`), e todas as entregas devem ser testadas (`lint`, `typecheck`, `test`, `build`) e sincronizadas em `main`, `backend` (`3401:3001`) e `frontend` (`3400:3000`).

Confirme que leu as diretrizes, a Constituição (`.specify/memory/constitution.md`) e as 7 skills customizadas, e aguarde meu próximo comando (ou comando `/speckit.*`).
```

---

## 2. Prompt Rápido para Nova Feature (Workflow GitHub Spec Kit + Subagentes)

```markdown
Usando a skill `.agents/skills/spec-kit/SKILL.md` e `.specify/memory/constitution.md`, vamos construir uma nova funcionalidade em **Spec-Driven Development (SDD)** no GTA6Maps Brasil:

**Ideia / Objetivo:** <descreva aqui o que deseja criar, ex.: sistema de anúncios AdSense + VIP, mini-jogo diário Desafio de Leonida, login Google/Discord...>

Siga o pipeline na ordem:
1. Crie a feature via `node .agents/skills/spec-kit/scripts/new-feature.mjs <slug> "<Título>"` e redija `spec.md` com o papel `spec-writer` (sem código ainda).
2. Se houver dúvidas de negócio/produto (`[NEEDS CLARIFICATION]`), faça perguntas objetivas (`/speckit.clarify`) antes de planejar.
3. Após minha aprovação do `spec.md`, acione `spec-architect` para preencher `plan.md` (com Constitution Check Gate e matriz das skills `.agents/skills/*` necessárias), `data-model.md` e `contracts/`.
4. Gere `tasks.md` e `checklist.md`, valide consistência (`/speckit.analyze`) e só então execute `/speckit.implement` com revisão final do `spec-auditor` e suíte completa de testes.
```

---

## Mapa Rápido do Repositório para Agentes de IA

| Caminho | Responsabilidade |
| :--- | :--- |
| [AGENTS.md](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/AGENTS.md) | Diretrizes mestras do repositório, topologia de portas na VPS e catálogo completo das skills instaladas. |
| [.agents/rules/engineering-standards.md](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/.agents/rules/engineering-standards.md) | Regra `always_on` com todos os contratos POO, SOLID, REST, Postgres, Redis e Zero Hardcoding. |
| [.specify/memory/constitution.md](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/.specify/memory/constitution.md) | Constituição SDD (Artigos I–VIII) usada no *Constitution Gate* de todo `plan.md`. |
| [.agents/skills/spec-kit/SKILL.md](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/.agents/skills/spec-kit/SKILL.md) | Skill do GitHub Spec Kit (`specify -> plan -> tasks -> checklist -> analyze -> implement`) e blueprints dos 4 subagentes. |
| [specs/](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/specs) | Especificações, planos técnicos, contratos e tarefas de novas features (`specs/NNN-feature/`). |
| [config/](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/config) | Fonte única de verdade JSON (`categories.config.json`, `pins.seed.json`, `assets.config.json`, `roles.config.json`, `locales/*.json`). |
| [backend/src/](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/backend/src) | API REST Fastify 5 em camadas POO/SOLID (`app.ts`, `DatabaseInitializer.ts`, `PinService.ts`, `ChecklistService.ts`, `AuthService.ts`). |
| [frontend/src/](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/frontend/src) | Aplicação Web Next.js 16 + MapLibre GL JS v6 (`LeonidaMap.tsx`, `MapSidebar.tsx`, `PinDetailDrawer.tsx`, `MapWorkspace.tsx`, `AssetRegistry.ts`). |
