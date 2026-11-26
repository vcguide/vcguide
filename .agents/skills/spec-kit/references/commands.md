# Comandos Operacionais do Spec Kit (`/speckit.*`) — GTA6Maps Brasil

Este guia descreve exatamente o que o agente deve executar ao receber cada comando Spec Kit ou solicitação equivalente em linguagem natural.

---

## 1. `/speckit.constitution`
- **Leia:** `AGENTS.md`, `.agents/rules/engineering-standards.md` e `.specify/memory/constitution.md`.
- **Faça:** Atualize apenas os artigos necessários de `.specify/memory/constitution.md` quando houver uma nova diretriz permanente do projeto (ex.: nova regra de monetização, domínio ou LGPD). Mantenha `AGENTS.md` sincronizado se alterar a lista de skills ou regras globais.

## 2. `/speckit.specify <descrição da feature>`
- **Acione o papel:** `spec-writer` (`.agents/skills/spec-kit/agents/spec-writer.md`).
- **Passos:**
  1. Gere o diretório da feature com `node .agents/skills/spec-kit/scripts/new-feature.mjs <slug> "<Título>"`.
  2. Preencha `specs/<NNN-slug>/spec.md` com **O QUÊ** e **POR QUÊ**: histórias P1/P2/P3, critérios *Dado/Quando/Então*, casos de borda, impacto LGPD/Direitos/i18n e itens `[NEEDS CLARIFICATION: ...]`.
  3. **Regra estrita:** zero nomes de tabelas SQL, frameworks, rotas `/v1/...` ou componentes React dentro do `spec.md`.

## 3. `/speckit.clarify`
- **Acione o papel:** `spec-writer`.
- **Passos:**
  1. Leia o `spec.md` ativo em `.specify/feature.json`.
  2. Identifique ambiguidades reais de produto (ex.: comportamento para usuário anônimo vs VIP, retenção de dados, regra de moderação).
  3. Faça até 5 perguntas objetivas de múltipla escolha (`ask_question` ou lista direta) ao usuário e atualize `spec.md` removendo os marcadores `[NEEDS CLARIFICATION]`.

## 4. `/speckit.plan`
- **Acione o papel:** `spec-architect` (`.agents/skills/spec-kit/agents/spec-architect.md`).
- **Passos:**
  1. Leia `spec.md` e `.specify/memory/constitution.md`.
  2. Leia **todas** as skills `.agents/skills/` aplicáveis ao escopo (ex.: `gta6maps-architecture`, `gta6maps-postgres`, `gta6maps-redis`, `gta6maps-config`, `gta6maps-maplibre`, `gta6maps-observability`, `drizzle-best-practices`, `vercel-react-best-practices`, etc.).
  3. Preencha o **Constitution Check Gate (Artigos I–VIII)** em `specs/<NNN-slug>/plan.md`. Se qualquer artigo falhar sem justificativa explícita aprovada pelo usuário, **pare e renegocie**.
  4. Documente entidades (`data-model.md`), endpoints (`/v1/public/*` vs `/v1/*` em `contracts/`), chaves Redis (`gta6maps:*`), arquivos `config/*.config.json`, chaves `config/locales/*.json` e arquitetura front-end.

## 5. `/speckit.tasks`
- **Acione o papel:** `spec-builder` (`.agents/skills/spec-kit/agents/spec-builder.md`).
- **Passos:**
  1. Converta `plan.md` em tarefas atômicas ordenadas por dependência dentro de `specs/<NNN-slug>/tasks.md` (`T001`, `T002`...).
  2. Marque com `[P]` tarefas que não editam os mesmos arquivos para permitir execução paralela.
  3. Garanta que toda tarefa cite os caminhos exatos de arquivos em `config/`, `backend/` e `frontend/`.

## 6. `/speckit.checklist`
- **Acione o papel:** `spec-auditor` (`.agents/skills/spec-kit/agents/spec-auditor.md`).
- **Passos:** Adapte `specs/<NNN-slug>/checklist.md` acrescentando verificações específicas da feature (ex.: webhook idempotente de pagamento, ocultação de anúncios para VIP, schema JSON-LD, etc.).

## 7. `/speckit.analyze`
- **Acione o papel:** `spec-auditor` (somente leitura).
- **Passos:** Cruze `spec.md`, `plan.md`, `tasks.md` e `.specify/memory/constitution.md` verificando se:
  - Todo requisito funcional (`RF-*`) está coberto por pelo menos uma tarefa em `tasks.md`.
  - Nenhuma tarefa viola artigos da Constituição (ex.: SQL fora de Repository, `KEYS *`, hardcoding sem JSON, falta de tradução EN-US/PT-BR).
  - Aponte lacunas antes de iniciar `/speckit.implement`.

## 8. `/speckit.implement`
- **Acione os papéis:** `spec-builder` (execução) -> `spec-auditor` (revisão final).
- **Passos:**
  1. Execute `tasks.md` fase por fase, paralelizando blocos `[P]` quando seguro.
  2. Marque `- [x]` em `tasks.md` somente após cada grupo ser verificado.
  3. Rode os portões obrigatórios do Artigo VIII (`lint`, `typecheck`, `test`, `validate:assets`, `build`, paridade de locales).
  4. Chame `spec-auditor` para revisão final com `code-review-and-quality` e `differential-review`.
  5. Faça commit na `main` e sincronize `git push origin main main:backend main:frontend`.
