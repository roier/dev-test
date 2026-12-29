# =============================================================================
# SMART Pump — Multi-stage Production Dockerfile
# Build context must be the repository root (`dev-test/`):
#   docker build -f deploy/Dockerfile -t smart-pump:latest .
# =============================================================================

# -----------------------------------------------------------------------------
# Stage 1: Build the Vite + React SPA (`client/`)
# -----------------------------------------------------------------------------
FROM node:24-alpine AS client-builder

WORKDIR /build/client

COPY client/package*.json ./
RUN if [ -f package-lock.json ]; then \
      npm ci --no-audit --no-fund; \
    else \
      npm install --no-audit --no-fund; \
    fi

COPY client/index.html client/vite.config.js ./
COPY client/public ./public
COPY client/src ./src
RUN npm run build

# -----------------------------------------------------------------------------
# Stage 2: Production Node.js runtime (`api/` + `lowdb` + built SPA)
# -----------------------------------------------------------------------------
FROM node:24-alpine AS runtime

WORKDIR /app

# Install API production dependencies
COPY api/package*.json ./api/
RUN cd /app/api && \
    if [ -f package-lock.json ]; then \
      npm ci --omit=dev --no-audit --no-fund; \
    else \
      npm install --omit=dev --no-audit --no-fund; \
    fi

# Copy API source, built Vite frontend, and initial lowdb seed data
COPY api/src ./api/src
COPY --from=client-builder /build/client/dist ./client/dist
COPY data/ ./data/

# Ensure non-root `node` user owns the app and writable lowdb data directory
RUN chown -R node:node /app

ENV NODE_ENV=production \
    PORT=3001 \
    SERVE_STATIC=true

USER node

# Persist lowdb JSON store (`data/users.json`) across container restarts/rebuilds
VOLUME ["/app/data"]

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3001}/api/health" || exit 1

WORKDIR /app/api

CMD ["npm", "start"]
