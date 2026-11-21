# 🌴 GTA6Maps Brasil

Mapa interativo brasileiro para **Grand Theft Auto VI (Leonida & Vice City)** construído com arquitetura desacoplada **Front-End (`frontend/`) + Back-End REST (`backend/`) + Configuração 100% JSON (`config/*.config.json`)**, focado exclusivamente no que está **realmente dentro do jogo** (**2.546 pinos in-game em 71 categorias oficiais**), com guias em vídeo, editor de fotos em alta resolução (`GTA VI` vs `Flórida Real`) e checklist híbrido (`localStorage` sem login + sincronização opcional em nuvem no PostgreSQL 16 e Redis 7).

---

## 🤖 Iniciando um Novo Chat com IA (Prompt de Onboarding)

Para iniciar uma nova sessão com qualquer agente de IA já alinhado com nossos padrões POO, SOLID, skills e arquitetura, utilize o prompt pronto em:
- **[docs/AI_BOOTSTRAP_PROMPT.md](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/docs/AI_BOOTSTRAP_PROMPT.md)**
- Regras globais sempre ativas: **[AGENTS.md](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/AGENTS.md)** e **[.agents/rules/engineering-standards.md](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/.agents/rules/engineering-standards.md)**
- Plano técnico e estado atual: **[docs/IMPLEMENTATION_PLAN.md](file:///Users/lucas/Documents/Develop/gtamaps/gta6maps/docs/IMPLEMENTATION_PLAN.md)**

---

## ✨ Funcionalidades Principais em Produção

1. **Catálogo 100% In-Game (`2.546` Pinos & `71` Categorias em `8` Grupos)**:
   - Apenas elementos reais do jogo (seguindo a curadoria do `gta6gps.com`), incluindo **Comida e Bebida**, **Lojas**, **Carros e Dinheiro**, **Transporte**, **Crimes e Trabalhos**, **Atividades e Missões**, **Colecionáveis** (incluindo *Descobertas Subaquáticas*, *Acrobacias Aéreas* e *Pontos de Pesca* no mar das Ilhas de Leonida) e **Referências do Mapa**.
2. **Mapa Padrão WebGL2 a 60fps (`MapLibre GL JS v6`) + Desambiguação Inteligente em Zoom-Out**:
   - Camada única padrão de alta resolução (`Satélite / Leonida`, zooms `0..6` até `65.536 x 65.536 px`) sem poluição visual no rodapé.
   - Ao clicar em ícones agrupados quando o mapa está afastado (*zoom-out*), o mapa aproxima suavemente e exibe um seletor rápido com os pinos próximos para clique preciso.
3. **Barra de Navegação Fixa com Seta Minimizar/Maximizar & Atalho Global `ESC`**:
   - O cabeçalho da sidebar permanece fixo no canto superior esquerdo com busca rápida sempre acessível e botão com seta (`Minimizar` / `Filtros`) para recolher ou expandir a lista de categorias.
   - Pressionar `ESC` fecha qualquer modal aberto (`SyncProgressDialog`, `AuthModal`), fecha a gaveta de detalhes do pino (`PinDetailDrawer`) ou minimiza o menu lateral.
4. **Fotos HD Editáveis (`GTA VI` & `Flórida Real`)**:
   - Cada pino possui alternância entre foto **GTA VI (In-Game)** e **Flórida Real**, além do botão **`Editar Foto HD`** para colar uma URL ou enviar imagem em alta resolução do computador (salva instantaneamente no navegador e, quando autenticado, persistida via `PATCH /v1/pins/:slug/media` no PostgreSQL + Redis, além de editável em `config/pins.seed.json`).
5. **Checklist Sem Login + Sincronização Opcional na Nuvem**:
   - Todo progresso fica salvo automaticamente no navegador (`localStorage`). Se o jogador decidir entrar (`@username` único ou `email`), o sistema pergunta como deseja sincronizar com o PostgreSQL + Redis (`Mesclar`, `Usar Nuvem` ou `Manter Local`).

---

## 🏗️ Arquitetura & Padrões Obrigatórios

- **POO & SOLID Estritos**: Back-End organizado em `Controllers -> Services -> Repositories -> Domain/Algorithms -> Infrastructure` com injeção de dependência via interfaces.
- **API REST (Pública vs Privada)**:
  - **API Pública (`/v1/public/*`)**: `health`, `status`, `config`, `enums`, `assets`, `translations`, `auth/register`, `auth/login`, `pins`, `pins/:slug`, `catalog/summary`.
  - **API Privada (`/v1/*`)**: protegida por `AuthGuard` (`401`/`403` em RFC 9457 Problem Details com `incidentId` auditado em `log_errors`), incluindo `/v1/me`, `/v1/checklist/*`, `/v1/pins/:slug/media` e `/v1/admin/roles`.
- **Translates 100% JSON (`config/locales/*.json`)**: lookup `O(1)` em memória no back-end e no front-end, sem consultas ao banco.
- **Zero Hardcoding (`config/*.config.json`)**: textos, SEO, tema, regiões, 71 categorias, 2.546 pinos, 96 ícones SVG, camadas de mapa e provedores de vídeo são 100% configuráveis via JSON validado por Zod + `npm run validate:assets`.

---

## 🌿 Estratégia de Branches & Deploys Independentes

- **`main`**: linha base integrada (`backend/`, `frontend/`, `config/`, `.agents/`, `docs/`).
- **`backend`**: dispara apenas `backend-ci.yml` e `backend-deploy.yml`, atualizando o container `gta6maps-backend` (`--no-deps`) sem derrubar o Front-End.
- **`frontend`**: dispara apenas `frontend-ci.yml` e `frontend-deploy.yml`, atualizando o container `gta6maps-frontend` (`--no-deps`) sem derrubar o Back-End ou bancos.

---

## 🐳 Topologia de Portas na VPS Compartilhada (Ryzen)

| Serviço | Container | Porta no Host (VPS) | Porta Default | Motivo da Alteração |
| :--- | :--- | :---: | :---: | :--- |
| **GTA6Maps Front-End** | `gta6maps-frontend` | `3400` | `3000` | Evita conflito com Grafana do KowaMC (`3000`) e Cofrinho API (`3333`). |
| **GTA6Maps Back-End** | `gta6maps-backend` | `3401` | `3000`/`3001` | Evita conflito com KowaMC (`3000`), Cofrinho (`3333`) e Front-End (`3400`). |
| **GTA6Maps Postgres** | `gta6maps-postgres` | `127.0.0.1:5434` | `5432` | Evita conflito com Postgres do KowaMC (`5432`) e Cofrinho (`5433`), com bind loopback. |
| **GTA6Maps Redis** | `gta6maps-redis` | `127.0.0.1:6381` | `6379` | Evita conflito com Redis do KowaMC (`6379`) e Cofrinho (`6380`), com bind loopback + senha. |

---

## 🚀 Executando Localmente

### Via Docker Compose (Stack Completa)
```bash
cp .env.example .env
docker compose up -d --build
```
- Front-End: `http://localhost:3400`
- Back-End REST & Swagger: `http://localhost:3401/v1/public/status` e `http://localhost:3401/docs`

### Desenvolvimento Separado
```bash
# Terminal 1 — Back-End
cd backend && cp .env.example .env && npm install && npm run dev

# Terminal 2 — Front-End
cd frontend && cp .env.example .env.local && npm install && npm run dev
```
