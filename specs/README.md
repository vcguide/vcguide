# Especificações de Features (`specs/`) — Spec-Driven Development

Este diretório armazena as especificações, planos técnicos, modelos de dados, contratos REST, checklists e listas de tarefas de cada nova funcionalidade ou módulo do **GTA6Maps Brasil** usando o fluxo **GitHub Spec Kit (`spec-kit`)**.

## Estrutura de Cada Feature

```text
specs/
└── 001-nome-da-feature/
    ├── spec.md         # O QUÊ e POR QUÊ (sem detalhes técnicos de implementação)
    ├── plan.md         # O COMO (Constitution Check Gate, arquitetura, DB, Redis, UI)
    ├── tasks.md        # Checklist sequencial/paralelo de implementação (- [ ])
    ├── checklist.md    # Portão de auditoria final (SOLID, LGPD, Segurança, SEO, A11y)
    ├── data-model.md   # (Opcional) Entidades Drizzle/Postgres e índices
    ├── research.md     # (Opcional) Investigação técnica prévia
    └── contracts/      # (Opcional) Schemas Zod / OpenAPI da entrega
```

## Como Criar uma Nova Feature
Execute o gerador automático:

```bash
node .agents/skills/spec-kit/scripts/new-feature.mjs <slug-da-feature> "<Título da Feature>"
```

Ou peça diretamente à IA no chat:
- `/speckit.specify <descrição do que deseja criar>`
