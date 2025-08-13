# Dockerfile

# ---- Base Stage ----
FROM node:20-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

WORKDIR /app

# ---- Build Stage ----
FROM base AS builder

COPY package.json pnpm-lock.yaml* ./
COPY tsconfig.json tsconfig.server.json ./

RUN pnpm install --frozen-lockfile --prod=false

COPY . .

# Compile server.ts
RUN pnpm exec tsc -p tsconfig.server.json

# Build Next.js app
RUN pnpm build

# ---- Production Stage ----
FROM base AS runner

COPY --from=builder /app/next.config.ts ./
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./

# Copy compiled server
COPY --from=builder /app/dist ./dist

EXPOSE 3010 8080

CMD ["sh", "-c", "node dist/server.js & pnpm start"]