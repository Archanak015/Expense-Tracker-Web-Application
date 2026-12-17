# ---- Stage 1: Base ----
FROM node:25-alpine AS base
WORKDIR /app
RUN apk add --no-cache dumb-init

# ---- Stage 2: Development (Hot Reload) ----
FROM base AS dev
ENV NODE_ENV=development
COPY package*.json ./
RUN npm ci
COPY . .
RUN mkdir -p /app/uploads/avatars /app/logs
EXPOSE 5000
CMD ["dumb-init", "npx", "nodemon", "src/server.js"]

# ---- Stage 3: Production Dependencies ----
FROM base AS deps
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# ---- Stage 4: Production Runtime (Minimal Non-Root) ----
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=5000

RUN addgroup -g 1001 -S nodejs \
  && adduser -S appuser -u 1001 -G nodejs

COPY --from=deps /app/node_modules ./node_modules
COPY package*.json ./
COPY src ./src
COPY scripts ./scripts

RUN mkdir -p /app/uploads/avatars /app/logs \
  && chown -R appuser:nodejs /app

USER appuser

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:5000/api/health || exit 1

CMD ["dumb-init", "node", "src/server.js"]
