# =============================================================================
# GTA6MAPS BACKEND - PRODUCAO FASTIFY REST API (Node.js 24 Slim)
# Contexto de build deve ser a raiz do repositorio para acessar backend/ e config/
# =============================================================================

FROM node:24-slim AS deps
WORKDIR /app

COPY backend/package.json backend/package-lock.json ./
RUN npm ci

FROM node:24-slim AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY backend/ ./
RUN npm run build && npm prune --omit=dev

FROM node:24-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3001
ENV CONFIG_DIR=/app/config

COPY --from=builder --chown=node:node /app/package*.json ./
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --from=builder --chown=node:node /app/drizzle.config.ts ./drizzle.config.ts
COPY --chown=node:node config ./config

USER node

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3001/v1/public/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/server.js"]
