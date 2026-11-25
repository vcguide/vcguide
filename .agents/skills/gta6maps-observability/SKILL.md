---
name: gta6maps-observability
description: Guia canônico de observabilidade, Grafana Provisioning, papel somente-leitura PostgreSQL (`gta6maps_grafana_ro`), telemetria batched LGPD-aware e ErrorAuditor com AsyncLocalStorage no GTA6Maps Brasil.
---

# GTA6Maps — Observabilidade, Auditoria & LGPD

## 1. Stack de Observabilidade (Container `gta6maps-grafana`)
- **Grafana (`127.0.0.1:3402 -> 3000`)** provisionado exclusivamente via código em `infra/grafana/provisioning/`:
  - Datasource PostgreSQL (`infra/grafana/provisioning/datasources/postgres.yml`) usando credenciais dedicadas `${GRAFANA_DB_USER}` / `${GRAFANA_DB_PASSWORD}` (`gta6maps_grafana_ro`).
  - Dashboards versionados em JSON (`infra/grafana/provisioning/dashboards/gta6maps/`).
- **Segurança no PostgreSQL para Grafana**:
  - Role `gta6maps_grafana_ro` (`NOSUPERUSER NOCREATEDB NOCREATEROLE`) recebe `SELECT` nas tabelas de leitura e **NUNCA** possui acesso à coluna `users.password_hash` (concessão explícita por colunas públicas/operacionais).
  - IPs exibidos no dashboard (`us.ip`) devem ser mascarados (ex.: `regexp_replace(..., '(\d+)$', 'xxx')`) antes da exibição.

## 2. ErrorAuditor (DIP + Anti-Recursão + FK Fallback)
- `backend/src/domain/errors/ErrorAuditor.ts` implementa `IErrorAuditor` e recebe `IErrorLogRepository` (`ErrorLogRepository`) via DI — zero import direto de Drizzle ou SQL no domínio.
- Utiliza `AsyncLocalStorage<boolean>` (`auditScope`) por contexto assíncrono para impedir recursão infinita quando a própria persistência em `log_errors` falha.
- Trata erro PostgreSQL `23503` (inspecionando `error.code ?? error.cause?.code` via `extractPgErrorCode`) re-tentando inserção com `userId = null`.
- Falhas 5xx não tratadas passam pelo `setErrorHandler` global RFC 9457 (`application/problem+json`) e geram `incidentId` único.

## 3. Telemetria Batched & Consentimento LGPD
- **Front-End (`TelemetryClient.ts`)**:
  - Todo `track()`, `heartbeat()` e `flush()` é bloqueado até que `hasAnalyticsConsent()` confirme consentimento analítico explícito em `gta6maps-consent-v1`.
  - Ouve `gta6maps:consent-updated` para iniciar heartbeats imediatamente ao aceitar ou limpar fila/timers ao revogar consentimento.
- **Back-End (`TelemetryService.ts` + `TelemetryRepository.ts`)**:
  - Logs `api_request_logs` são acumulados em buffer (flush a cada `3s` ou `100` registros e drenagem garantida no hook `onClose`).
  - Limpeza de retenção (`pruneOldLogs`: 30 dias `api_request_logs`, 90 dias `analytics_events`) executa em lotes limitados (`LIMIT 10000`) para evitar locks longos e OOM.
  - Resolução GeoIP (`GeoIpResolver.ts`) nunca bloqueia respostas de telemetria (`Promise`/timer não-bloqueante + proteção RFC 1918/private IPs + `clearTimeout` em `finally`).
