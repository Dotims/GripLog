# syntax=docker/dockerfile:1

# Build from the repository root: docker build -f apps/web/Dockerfile -t griplog-web .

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

# Nothing here reads API_URL or SITE_URL: the build fits every environment.
FROM deps AS build
COPY packages/core packages/core
COPY apps/web apps/web
RUN npm run build --workspace @griplog/web

# The browser's files alone, for a CDN to serve: docker build --target static --output <folder>
FROM scratch AS static
COPY --from=build /repo/apps/web/.next/static /

# A stage of its own, so a build can take the file from a folder: --build-context lambda-adapter=<folder>
FROM public.ecr.aws/awsguru/aws-lambda-adapter:1.1.0 AS lambda-adapter

# The standalone output has no native addons, so it moves from the Debian build stage to Alpine.
FROM node:22-alpine AS run
# Unused outside AWS Lambda; there it turns Lambda events into HTTP requests for the server below.
COPY --from=lambda-adapter /lambda-adapter /opt/extensions/lambda-adapter
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=8080 HOSTNAME=0.0.0.0 \
    AWS_LWA_READINESS_CHECK_PATH=/login
WORKDIR /app
# The server never writes here, so the files stay root-owned and a read-only filesystem is fine.
COPY --from=build /repo/apps/web/.next/standalone ./
USER node
EXPOSE 8080
# API_URL and SITE_URL come from the environment the container is started in.
CMD ["node", "apps/web/server.js"]
