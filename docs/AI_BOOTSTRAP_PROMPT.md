# Prompt Inicial de Contexto & Onboarding para IAs — GTA6Maps Brasil

> **Como usar:** Cole o bloco abaixo no início de qualquer nova conversa com uma IA (Antigravity, Claude, GPT, Gemini, Cursor, Codex) para que o agente compreenda instantaneamente a arquitetura, regras inegociáveis, skills, estado atual e objetivos do **GTA6Maps Brasil**.

---

## Bloco de Prompt (Copiar e Colar)

```markdown
Você está assumindo a engenharia do projeto **GTA6Maps Brasil** (`/Users/lucas/Documents/Develop/gtamaps/gta6maps`), o mapa interativo brasileiro de **Grand Theft Auto VI (Leonida & Vice City)** em produção na VPS Ryzen (`198.89.99.42:3400` Front-End Web e `198.89.99.42:3401` Back-End REST + Swagger `/docs`).

Antes de escrever qualquer código ou propor mudanças, leia obrigatoriamente:
1. `AGENTS.md` e `.agents/rules/engineering-standards.md` (Regras globais sempre ativas e inegociáveis)
2. `docs/AI_BOOTSTRAP_PROMPT.md` e `docs/IMPLEMENTATION_PLAN.md`
3. As 5 skills customizadas do projeto em `.agents/skills/`:
   - `.agents/skills/gta6maps-architecture/SKILL.md`
   - `.agents/skills/gta6maps-config/SKILL.md`
   - `.agents/skills/gta6maps-postgres/SKILL.md`
   - `.agents/skills/gta6maps-redis/SKILL.md`
   - `.agents/skills/gta6maps-maplibre/SKILL.md`

### O que estamos construindo e onde queremos chegar
- **Produto**: A versão brasileira definitiva e aprimorada do mapa interativo do GTA 6 (inspirada na curadoria in-game limpa do `gta6gps.com`), focada no conteúdo completo de Leonida e Vice City (catálogo carregado dinamicamente de `config/pins.seed.json` e `config/categories.config.json`: lojas, comida e bebida, carros e dinheiro, transporte, crimes e trabalhos, missões, atividades e colecionáveis terrestres e no mar), enriquecida com:
  1. **Guias curtos em vídeo (Lazy Facade)** ensinando exatamente como chegar a cada local, com crédito aos criadores brasileiros.
  2. **Sistema Editável de Fotos HD (`GTA VI` vs `Flórida Real`)**: cada pino permite alternar e atualizar imagens em alta resolução tanto no navegador (`localStorage`), quanto no banco (`PATCH /v1/pins/:slug/media` -> PostgreSQL + invalidação Redis) ou via `config/pins.seed.json` (`gamePhotoUrl` e `realPhotoUrl`).
  3. **UX Sem Atrito (Login 100% Opcional)**: o jogador usa o mapa, filtra categorias, minimiza/maximiza a barra fixa com seta ou tecla `ESC` e marca seu progresso salvo automaticamente no navegador (`Zustand` + `localStorage`). Se desejar criar conta ou entrar (`@username` único ou `email`), o modal `SyncProgressDialog` pergunta explicitamente se deseja **mesclar** (`merge`), **usar apenas a nuvem** (`cloud_only`) ou **manter apenas local** (`keep_local_only`).

### Requisitos Arquiteturais Inegociáveis
1. **POO & SOLID Estritos**:
   - Back-End (`backend/`, Fastify 5 + TypeScript + Drizzle + Zod): `Controller -> Service -> Repository -> Domain/Algorithms -> Infrastructure`, com Injeção de Dependência via interfaces (`IDatabaseClient`, `ICacheService`, `IConfigProvider`, `ITranslationService`, `*Repository`).
   - Front-End (`frontend/`, Next.js 16 App Router + React 19 + MapLibre GL JS v6 + Zustand + TanStack Query): classes POO para `HttpClient`, `MapApiService`, `AuthApiService`, `ChecklistApiService`, `AssetRegistry` e `ErrorMapper`. O `frontend/` jamais acessa Postgres ou Redis diretamente.
2. **API REST (Pública `/v1/public/*` vs Privada `/v1/*`) + Framework Errors/Messages/Translates**:
   - Erros em **RFC 9457 Problem Details** (`application/problem+json`) com `incidentId` gravado em `log_errors` pelo `ErrorAuditor` (anti-recursão + fallback FK `23503`).
   - **Translates 100% em JSON (`config/locales/*.json`)**: lookup `O(1)` em memória (`TranslationService`), **sem tabela de traduções no banco de dados**.
3. **PostgreSQL 16 (`127.0.0.1:5434:5432`) 100% Numérico**:
   - Todas as tabelas do schema relacional (catálogo, comunidade, votos únicos, auditoria `log_errors` e telemetria `api_request_logs`/`analytics_events`) usam `BIGSERIAL PRIMARY KEY` (`1, 2, 3...`), timestamps `BIGINT` epoch ms (`Date.now()`) e FKs explícitas (`ON DELETE CASCADE | RESTRICT | SET NULL`).
4. **Redis 7 (`127.0.0.1:6381:6379`) com Circuit Breaker**:
   - Namespace `gta6maps:*`, TTL obrigatório, sessões `<1ms`, rate limiting e invalidação via `SCAN + PIPELINE DEL` (proibido `KEYS *`).
5. **Zero Hardcoding (`config/*.config.json`)**:
   - Tudo é configurável via JSON (`app`, `map`, `assets`, `theme`, `regions`, `categories`, `roles`, `video-providers`, `enums`, `pins.seed` e `locales/*.json`) e validado por `npm run validate:assets`.
6. **Branches & Deploys Independentes**:
   - Mantenha sempre `main`, `backend` (`3401:3001`) e `frontend` (`3400:3000`) sincronizadas no GitHub (`https://github.com/gta6maps/gta6maps.git`).

Confirme que leu as regras, as 5 skills customizadas e aguarde minha próxima instrução.
```

---

## Mapa Rápido do Repositório para Agentes de IA

| Caminho | Responsabilidade |
| :--- | :--- |
| [AGENTS.md](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/AGENTS.md) | Diretrizes mestras do repositório, topologia de portas na VPS e catálogo das 33 skills instaladas. |
| [.agents/rules/engineering-standards.md](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/.agents/rules/engineering-standards.md) | Regra `always_on` com todos os contratos POO, SOLID, REST, Postgres, Redis e Zero Hardcoding. |
| [config/](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/config) | Fonte única de verdade JSON (`categories.config.json`, `pins.seed.json`, `assets.config.json`, `roles.config.json`, `locales/*.json`). |
| [backend/src/](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/backend/src) | API REST Fastify 5 em camadas POO/SOLID (`app.ts`, `DatabaseInitializer.ts`, `PinService.ts`, `ChecklistService.ts`, `AuthService.ts`). |
| [frontend/src/](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/frontend/src) | Aplicação Web Next.js 16 + MapLibre GL JS v6 (`LeonidaMap.tsx`, `MapSidebar.tsx`, `PinDetailDrawer.tsx`, `MapWorkspace.tsx`, `AssetRegistry.ts`). |
