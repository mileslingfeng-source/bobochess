# Production & Open-Source Game Server Container (Node 22 LTS)
FROM node:22-slim

WORKDIR /app

# Install curl for container healthcheck
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Install dependencies first for optimal Docker layer caching
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci

# Copy server & shared deterministic combat/rules core
COPY server ./server
COPY src/shared ./src/shared
COPY src/game/units.ts src/game/types.ts ./src/game/

# Ensure persistent runtime data directory exists
RUN mkdir -p /app/server/data/telemetry

ENV NODE_ENV=production
ENV PORT=2567

EXPOSE 2567

HEALTHCHECK --interval=20s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -fsS http://127.0.0.1:2567/api/health >/dev/null || exit 1

CMD ["npx", "tsx", "server/index.ts"]
