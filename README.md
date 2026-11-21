# 🌴 GTA6Maps Brasil

Mapa interativo brasileiro para **Grand Theft Auto VI (Leonida & Vice City)** construído com arquitetura desacoplada **Front-End (`frontend/`) + Back-End REST (`backend/`) + Configuração Dinâmica (`config/*.config.json`)**, pronto para escalar em Web e futuros aplicativos móveis nativos.

---

## 🏗️ Arquitetura & Padrões Obrigatórios

- **POO & SOLID Estritos**: Back-End organizado em `Controllers -> Services -> Repositories -> Domain/Algorithms -> Infrastructure` com injeção de dependência via interfaces.
- **API REST (Pública vs Privada)**:
  - **API Pública (`/v1/public/*`)**: `health`, `status`, `config`, `enums`, `assets`, catálogo de pinos, categorias, regiões e cheats.
  - **API Privada (`/v1/*`)**: protegida por `AuthGuard` (`401`/`403` em RFC 9457 Problem Details com `incidentId` auditado em `log_errors`).
- **Zero Hardcoding (`config/*.config.json`)**: textos, SEO, tema, regiões, categorias, assets/ícones, camadas de mapa e provedores de vídeo são 100% configuráveis via JSON validado por Zod.
- **Isolamento Front-End / Back-End**: o `frontend/` comunica exclusivamente via REST (`HttpClient`) e nunca acessa Postgres ou Redis diretamente.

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
