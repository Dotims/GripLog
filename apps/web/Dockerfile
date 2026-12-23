# syntax=docker/dockerfile:1

# Build from the repository root: docker build -f apps/web/Dockerfile --build-arg API_URL=<api origin> -t griplog-web .

FROM node:22-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /repo

# Only the manifests, so this layer is reused until a dependency changes.
FROM base AS deps
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/mcp/package.json apps/mcp/
COPY apps/mobile/package.json apps/mobile/
COPY apps/web/package.json apps/web/
COPY packages/catalogue/package.json packages/catalogue/
COPY packages/core/package.json packages/core/
# Scripts stay off: the root postinstall patches a package that only the mobile app installs.
RUN --mount=type=cache,target=/root/.npm npm ci --workspace @griplog/web --ignore-scripts

FROM deps AS build
COPY packages/core packages/core
COPY apps/web apps/web
# The proxy rewrites and NEXT_PUBLIC_* values are fixed here, at build time.
ARG API_URL=http://localhost:3000
ARG SITE_URL=http://localhost:8080
ARG NEXT_PUBLIC_DEMO_EMAIL=""
ARG NEXT_PUBLIC_DEMO_PASSWORD=""
RUN npm run build --workspace @griplog/web

FROM base AS run
# The same addresses at run time unless the container is started with others.
ARG API_URL=http://localhost:3000
ARG SITE_URL=http://localhost:8080
ENV NODE_ENV=production PORT=8080 HOSTNAME=0.0.0.0 API_URL=$API_URL SITE_URL=$SITE_URL
WORKDIR /app
# Owned by the runtime user: regenerated pages are written next to the prebuilt ones.
COPY --from=build --chown=node:node /repo/apps/web/.next/standalone ./
USER node
EXPOSE 8080
CMD ["node", "apps/web/server.js"]
