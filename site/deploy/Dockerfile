# API + in-process mail worker (WORKER_IN_SERVER=true). Build context is site/ (the workspace root):
#   fly deploy --config deploy/fly.toml --dockerfile deploy/Dockerfile      (run from site/)
# The web app (apps/web) is NOT in this image; it ships as static files to Cloudflare.
FROM node:24-slim AS build
WORKDIR /app
# Every workspace manifest is copied so npm ci sees the same tree as package-lock.json.
COPY package.json package-lock.json .npmrc ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY content/package.json content/
RUN npm ci --workspace @portfolio/api --workspace @portfolio/shared --include-workspace-root
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN npm run build -w @portfolio/shared && npm run build -w @portfolio/api

FROM node:24-slim AS run
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY content/package.json content/
RUN npm ci --omit=dev --workspace @portfolio/api --workspace @portfolio/shared && npm cache clean --force
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/api/dist apps/api/dist
COPY apps/api/migrations apps/api/migrations
USER node
EXPOSE 5181
CMD ["npm", "run", "start", "-w", "@portfolio/api"]
