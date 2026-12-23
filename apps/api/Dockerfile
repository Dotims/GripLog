# syntax=docker/dockerfile:1
# Build from the repository root: docker build -f apps/api/Dockerfile -t griplog-api .

FROM node:22-alpine AS build
WORKDIR /repo
# npm ci checks the lockfile against every workspace, so all manifests are needed, not their code.
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/mcp/package.json apps/mcp/
COPY apps/mobile/package.json apps/mobile/
COPY apps/web/package.json apps/web/
COPY packages/catalogue/package.json packages/catalogue/
COPY packages/core/package.json packages/core/
RUN --mount=type=cache,target=/root/.npm \
    npm ci --ignore-scripts --workspace @griplog/api --workspace @griplog/core --workspace @griplog/catalogue
COPY packages/core packages/core
COPY packages/catalogue packages/catalogue
COPY apps/api apps/api
RUN npm run build --workspace @griplog/api

# A stage of its own, so a build can take the file from a folder: --build-context lambda-adapter=<folder>
FROM public.ecr.aws/awsguru/aws-lambda-adapter:1.1.0 AS lambda-adapter

FROM node:22-alpine AS runtime
# Unused outside AWS Lambda; there it turns Lambda events into HTTP requests for the server below.
COPY --from=lambda-adapter /lambda-adapter /opt/extensions/lambda-adapter
ENV NODE_ENV=production \
    PORT=8080 \
    MIGRATIONS_DIR=/app/drizzle \
    AWS_LWA_READINESS_CHECK_PATH=/health
WORKDIR /app
COPY --from=build /repo/apps/api/dist ./dist
COPY --from=build /repo/apps/api/drizzle ./drizzle
USER node
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --retries=5 \
    CMD wget -qO- http://127.0.0.1:8080/health || exit 1
CMD ["node", "--enable-source-maps", "dist/index.mjs"]
