# Feature Specification: <FEATURE_TITLE>

- **Feature Slug:** `<NNN-feature-slug>`
- **Status:** `Draft` (`Draft` | `Clarified` | `Planned` | `In Progress` | `Done`)
- **Created At:** `<YYYY-MM-DD>`
- **Owner Skill Chain:** `spec-kit` -> `spec-writer`

> **Regra de Ouro da Especificação (SDD):** Este documento descreve exclusivamente **O QUÊ** construir e **POR QUÊ** (valor para o jogador/negócio, jornadas, critérios de aceitação e regras). **Não mencione stacks, tabelas SQL, nomes de classes ou rotas técnicas aqui** — isso pertence ao `plan.md`.

---

## 1. Visão Geral & Problema a Resolver
Explique claramente a dor atual dos jogadores, moderadores ou operação e qual resultado mensurável esta entrega desbloqueia.

## 2. Histórias de Usuário & Critérios de Aceitação

### US-01 (Prioridade P1 — Essencial): <Título curto>
**Como** `<tipo de usuário: jogador anônimo | conta gratuita | VIP | criador | moderador | admin>`,
**quero** `<ação/capacidade desejada>`,
**para que** `<benefício claro>`.

- **Cenários de Aceitação (Given / When / Then):**
  1. **Dado** `<contexto inicial>`, **quando** `<ação do usuário>`, **então** `<resultado observável esperado>`.
  2. **Dado** `<condição de erro ou borda>`, **quando** `<ação>`, **então** `<comportamento seguro esperado>`.

### US-02 (Prioridade P2 — Importante): <Título curto>
**Como** `<tipo de usuário>`,
**quero** `<ação/capacidade>`,
**para que** `<benefício>`.

- **Cenários de Aceitação:**
  1. **Dado** `...`, **quando** `...`, **então** `...`.

### US-03 (Prioridade P3 — Desejável / Futuro): <Título curto>
- ...

## 3. Requisitos Funcionais & Não-Funcionais

### Requisitos Funcionais
- **RF-01:** ...
- **RF-02:** ...

### Requisitos Não-Funcionais
- **RNF-01 (Performance / Mobile-First):** Funcionar de forma fluida em desktop e celular ("segunda tela") sem travamentos ou saltos de layout.
- **RNF-02 (Idioma PT-BR & EN-US):** Todos os rótulos e mensagens visíveis devem suportar PT-BR (padrão) e EN-US.
- **RNF-03 (Privacidade & LGPD):** Uso anônimo sem login obrigatório quando aplicável; coleta analítica respeitando consentimento.

## 4. Casos de Borda & Restrições
- O que acontece se o usuário estiver offline ou sem login?
- O que acontece se o usuário já possuir dados locais e fizer login?
- Quais limites de abuso/spam precisam existir?

## 5. Impacto em LGPD, Direitos Autorais & Monetização
- **Dados Pessoais Envolvidos:** `[Nenhum | Especifique]`
- **Direitos Autorais / Marcas / Licenças:** `[Confirmar que não usa assets ripados ou marcas como produto próprio]`
- **Regra VIP / Anúncios (se aplicável):** `[Ocultar ads para VIP | Recurso exclusivo do software]`

## 6. Fora de Escopo (Non-Goals)
- Liste explicitamente o que **não** faz parte desta entrega para evitar *scope creep*.

## 7. Pontos em Aberto (`[NEEDS CLARIFICATION]`)
- [ ] `[NEEDS CLARIFICATION: ...]`

## 8. Critérios de Sucesso Mensuráveis
- [ ] `<Métrica objetiva de sucesso 1>`
- [ ] `<Métrica objetiva de sucesso 2>`
