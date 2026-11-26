# Constituição de Engenharia — GTA6Maps Brasil (Spec-Driven Development)

> Esta Constituição é a **fonte suprema de governança** para toda especificação, plano técnico, tarefa e implementação conduzida pelo **Spec Kit (`spec-kit`)** no repositório **GTA6Maps Brasil**. Qualquer decisão em `specs/<NNN-feature>/` que viole um artigo abaixo deve ser bloqueada no *Constitution Gate* antes de qualquer código ser escrito.

---

## Artigo I — POO & SOLID Estritos
- Separação obrigatória de camadas no Back-End (`backend/src/`):
  `Controller -> Service -> Repository -> Domain/Algorithms -> Infrastructure`.
- **DIP (Dependency Inversion Principle)**: nenhum `Service` instancia banco, cache ou provedor externo diretamente; todas as dependências são recebidas via interfaces no construtor (`IDatabaseClient`, `ICacheService`, `IConfigProvider`, `ITranslationService`, `*Repository`).
- **Isolamento Front-End / Back-End**: `frontend/src/` comunica exclusivamente via clientes REST POO (`HttpClient`, `MapApiService`, `AuthApiService`, `ChecklistApiService`, `TelemetryClient`), **jamais** importando PostgreSQL ou Redis.

## Artigo II — Contrato de API REST, RFC 9457 & Traduções 100% JSON
- **API Pública (`/v1/public/*`)** vs **API Privada (`/v1/*`)** protegida por `AuthGuard` (`@fastify/jwt` + sessão ativa Redis/PG + RBAC).
- Todo erro HTTP retorna **RFC 9457 Problem Details** (`application/problem+json`) com `type`, `title`, `status`, `detail`, `code`, `messageKey`, `incidentId` e `timestamp`, auditado em `log_errors` via `ErrorAuditor` (com trava anti-recursão `AsyncLocalStorage` e fallback FK `23503`).
- Mensagens localizadas e UI labels residem em **`config/locales/*.json`** (`pt-BR.json` e `en-US.json` sempre em paridade estrita de chaves) com lookup `O(1)` em memória — **sem tabelas de tradução no banco**.
- Toda nova rota REST deve possuir validação Zod e documentação viva no Swagger (`/docs`).

## Artigo III — PostgreSQL 16+ 100% Numérico & Integridade Referencial
- Consultas SQL / Drizzle ORM vivem **exclusivamente nos `Repositories`**.
- Todas as tabelas usam **`BIGSERIAL PRIMARY KEY`** (`mode: "number"`) crescente (`1, 2, 3...`), timestamps **`BIGINT`** em epoch ms (`Date.now()`) e chaves estrangeiras explícitas (`ON DELETE CASCADE | RESTRICT | SET NULL`).
- Mutações multi-tabela executam em transação atômica (`withTransaction`).

## Artigo IV — Redis 7+ (`gta6maps:*`), TTL & Circuit Breaker
- Toda chave usa prefixo `gta6maps:*` e **TTL obrigatório**.
- O `RedisCacheService` opera com **circuit breaker não-bloqueante** e fallback gracioso para PostgreSQL / `ConfigRegistry`.
- Rate limit atômico via script Lua; invalidação sempre via `SCAN + PIPELINE DEL` — **proibido `KEYS *`**.
- Atualizações no seed catálogo (`DatabaseInitializer`) invalidam `pins:*`, `catalog:*` e `cheats:*` no startup.

## Artigo V — Zero Hardcoding, Configuração JSON & Assets Originais
- Nenhuma lista de categorias, regiões, cargos, provedores de vídeo, parâmetros de mapa, tema ou assets pode ser hardcoded em TSX/TS. Tudo é declarado em `config/*.config.json` validado por Zod.
- Ícones do mapa são **100% SVGs vetoriais originais** em `frontend/public/assets/icons/*.svg`, rasterizados via **`sharp`** com canal alfa transparente no **Sprite Atlas 2x** (`leonida-v1@2x.png` + `.json`) e cache-busting via `assets.config.json` (`?v=...`).
- `npm --prefix frontend run validate:assets` deve passar com 100% dos assets físicos presentes.

## Artigo VI — Observabilidade, LGPD & Segurança Jurídica
- Telemetria client-side condicionada ao consentimento LGPD (`gta6maps-consent-v1`), flush em lote e visualização no Grafana (`127.0.0.1:3402`) usando exclusivamente o papel somente-leitura `gta6maps_grafana_ro` (sem acesso a `password_hash`).
- Autoatendimento LGPD Art. 18 preservado (`GET /v1/me/export` e `DELETE /v1/me`), histórico `ipHistory` limitado a no máximo 10 entradas e declaração de maioridade no cadastro.
- Resoluções geográficas de IP compatíveis com uso comercial (cabeçalhos Cloudflare + GeoJS; proibido `ip-api.com`).
- Conformidade contínua com `/creditos` (atribuição `CC BY 4.0` a `gtadb.org and all contributors`), `/dmca` (`Notice & Takedown`), `/privacidade`, `/termos`, `/cookies` e `/diretrizes`.

## Artigo VII — Experiência Bilíngue (PT-BR / EN-US) & UX WebGL2 Mobile-First
- **PT-BR como idioma padrão** em todos os textos de catálogo (`titlePt`, `descriptionPt`, `namePt`, `labelPt`) e **paridade bilíngue** preservando `titleEn`/`nameEn` para quem alternar para `EN-US`.
- Mapa WebGL2 MapLibre GL JS v6 com `symbol` layers sobre GPU Sprite Atlas 2x (proibido DOM `Marker` em massa), popups XSS-safe (`setDOMContent`) e vídeos sob Lazy Facade.

## Artigo VIII — Gates de Qualidade & Deploy em 3 Branches Sincronizadas
- Nenhuma entrega é concluída sem rodar e aprovar **após a última edição**:
  - Back-end: `lint`, `typecheck`, `test`, `build`.
  - Front-end: `validate:assets`, `lint`, `typecheck`, `test`, `build`.
  - Paridade JSON (`pt-BR.json` vs `en-US.json`).
- Branches `main`, `backend` (`3401:3001`) e `frontend` (`3400:3000`) mantidas sincronizadas (`git push origin main main:backend main:frontend`).
