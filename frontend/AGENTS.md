<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Front-End (`frontend/`) — Regras Específicas

- Este pacote é um **cliente REST puro** do `backend/` (`HttpClient`). Nunca importe `pg`, `drizzle-orm` ou `ioredis` no front-end.
- Todo texto de marca, SEO, região, categoria, ativo, camada de mapa e cor de tema deve ser lido de `config/*.config.json` (via `/v1/public/config` ou `LocalConfigLoader` no servidor).
