---
name: spec-kit
description: >-
  Spec-Driven Development (SDD) workflow and subagent orchestrator inspired by
  github/spec-kit for GTA6Maps Brasil. Use when creating a new feature or
  module via `/speckit.*` commands (`constitution`, `specify`, `clarify`, `plan`,
  `tasks`, `checklist`, `analyze`, `implement`), generating numbered specifications
  in `specs/`, enforcing `.specify/memory/constitution.md`, or coordinating the
  4 SDD subagents (`spec-writer`, `spec-architect`, `spec-auditor`, `spec-builder`)
  with all project and ecosystem skills.
---

# Spec Kit (SDD) — GTA6Maps Brasil

Fluxo estruturado de **Spec-Driven Development (SDD)** baseado no `github/spec-kit`, integrado diretamente à Constituição do projeto (`.specify/memory/constitution.md`), aos templates em `.specify/templates/`, aos subagentes especializados e às **32 skills** do repositório `.agents/skills/`.

---

## 1. Pipeline Canônico (`constitution -> implement`)

```text
/speckit.constitution  ->  Atualiza governança global (.specify/memory/constitution.md)
         ↓
/speckit.specify       ->  Gera specs/NNN-slug/spec.md (O QUÊ & POR QUÊ, zero código)
         ↓
/speckit.clarify       ->  Resolve [NEEDS CLARIFICATION] e casos de borda no spec.md
         ↓
/speckit.plan          ->  Gera plan.md (+ data-model.md, contracts/) + Constitution Gate
         ↓
/speckit.tasks         ->  Quebra o plano em tasks.md ordenadas por dependência ([P] paralelas)
         ↓
/speckit.checklist     ->  Personaliza checklist.md para revisão cruzada
         ↓
/speckit.analyze       ->  Audita consistência spec <-> plan <-> tasks <-> Constituição
         ↓
/speckit.implement     ->  Executa tasks.md, roda suíte completa de testes e audita o diff
```

Consulte o manual operacional detalhado de cada comando em [references/commands.md](./references/commands.md).

---

## 2. Como o `spec-kit` Orquestra Todas as Outras Skills

Cada fase do Spec Kit **ativa automaticamente** as skills especializadas certas em `.agents/skills/` para que nenhuma regra de arquitetura, banco, cache, UI, SEO ou LGPD seja esquecida:

| Fase SDD | Subagente Responsável | Skills Acionadas Automaticamente |
| :--- | :--- | :--- |
| **`constitution` & `specify` & `clarify`** | [`spec-writer`](./agents/spec-writer.md) | `domain-modeling`, `seo`, `accessibility`, `gta6maps-config` |
| **`plan`** *(API, Arquitetura & Dados)* | [`spec-architect`](./agents/spec-architect.md) | `gta6maps-architecture`, `gta6maps-config`, `gta6maps-postgres`, `gta6maps-redis`, `gta6maps-observability`, `api-and-interface-design`, `drizzle-best-practices`, `postgres-best-practices`, `redis-core` |
| **`plan`** *(UI, Mapa & Infra)* | [`spec-architect`](./agents/spec-architect.md) | `gta6maps-maplibre`, `frontend-design`, `shadcn`, `vercel-composition-patterns`, `vercel-react-best-practices`, `next-bundle-optimizer`, `next-cache-components-optimizer`, `docker-build-strategies`, `docker-compose-patterns`, `gh-actions` |
| **`tasks` & `implement`** | [`spec-builder`](./agents/spec-builder.md) | Todas as skills selecionadas em `plan.md` + `playwright-best-practices` + `schema` + `programmatic-seo` |
| **`checklist` & `analyze` & Pós-Impl** | [`spec-auditor`](./agents/spec-auditor.md) | `code-review-and-quality`, `differential-review`, `web-design-guidelines`, `core-web-vitals`, `accessibility`, `seo` |

---

## 3. Orquestração de Subagentes no Antigravity

Ao executar uma feature média/grande com subagentes (`define_subagent` + `invoke_subagent`), use os blueprints em `./agents/`:

1. **`spec-writer`** (`read-only` + gravação em `specs/`): redige e refina `spec.md`.
2. **`spec-architect`** (`read-only` + gravação em `specs/`): valida a Constituição, lê as skills `gta6maps-*` relevantes e gera `plan.md`, `data-model.md` e `contracts/`.
3. **`spec-builder`** (`EnableWriteTools: true`): lê `tasks.md` e implementa código, testes e traduções, mantendo tarefas `[P]` paralelizáveis.
4. **`spec-auditor`** (`read-only`): valida o código final contra `constitution.md`, `checklist.md`, `code-review-and-quality` e `differential-review` antes do commit/push.

---

## 4. Scaffolder de Nova Feature (CLI Local)

Antes de iniciar `/speckit.specify`, gere a pasta numerada da feature usando:

```bash
node .agents/skills/spec-kit/scripts/new-feature.mjs <slug-da-feature> "<Título da Feature>"
```

Modo de validação sem escrita:
```bash
node .agents/skills/spec-kit/scripts/new-feature.mjs --dry-run <slug-da-feature> "<Título da Feature>"
```

O script lê [feature.json](../../../.specify/feature.json) e instancia `spec.md`, `plan.md`, `tasks.md`, `checklist.md` e `contracts/` a partir de [templates/](../../../.specify/templates/).
