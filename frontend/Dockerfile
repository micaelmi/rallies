# syntax=docker/dockerfile:1.7

FROM node:22-slim AS builder

RUN corepack enable && corepack prepare pnpm@10.33.0 --activate

WORKDIR /app

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY frontend/package.json ./frontend/package.json
COPY backend/package.json ./backend/package.json

RUN pnpm install --frozen-lockfile --filter @rallies/frontend...

COPY frontend ./frontend

ARG NEXT_PUBLIC_API_BASE_URL
ARG NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=""
ARG NEXT_PUBLIC_CLERK_SIGN_IN_URL=/en/sign-in
ARG NEXT_PUBLIC_CLERK_SIGN_UP_URL=/en/sign-up
ARG NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=""

ENV NEXT_PUBLIC_API_BASE_URL=${NEXT_PUBLIC_API_BASE_URL}
ENV NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=${NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}
ENV NEXT_PUBLIC_CLERK_SIGN_IN_URL=${NEXT_PUBLIC_CLERK_SIGN_IN_URL}
ENV NEXT_PUBLIC_CLERK_SIGN_UP_URL=${NEXT_PUBLIC_CLERK_SIGN_UP_URL}
ENV NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=${NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY}
ENV NEXT_TELEMETRY_DISABLED=1

RUN pnpm --filter @rallies/frontend build

RUN mkdir -p /standalone && \
    cp -R /app/frontend/.next/standalone/. /standalone/ && \
    if [ -f /standalone/frontend/server.js ]; then \
      echo "frontend/server.js" > /standalone/.entrypoint && \
      mkdir -p /standalone/frontend/.next && \
      cp -R /app/frontend/.next/static /standalone/frontend/.next/static && \
      if [ -d /app/frontend/public ]; then cp -R /app/frontend/public /standalone/frontend/public; fi; \
    else \
      echo "server.js" > /standalone/.entrypoint && \
      mkdir -p /standalone/.next && \
      cp -R /app/frontend/.next/static /standalone/.next/static && \
      if [ -d /app/frontend/public ]; then cp -R /app/frontend/public /standalone/public; fi; \
    fi


FROM node:22-slim AS runner

RUN apt-get update && \
    apt-get install -y --no-install-recommends curl && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

COPY --from=builder --chown=node:node /standalone /app

USER node
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS -o /dev/null http://127.0.0.1:3000/en || exit 1

CMD ["sh", "-c", "exec node $(cat /app/.entrypoint)"]
