# Web app (apps/web) for self-hosting on Coolify (Oracle ARM64). Vercel ignores this file.
# Only the web + core workspaces are installed; Expo (apps/mobile) is skipped.
FROM node:24-alpine AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY packages/core/package.json packages/core/
COPY apps/mobile/package.json apps/mobile/
RUN npm ci -w @anv/web -w @anv/core --include-workspace-root --no-audit --no-fund

FROM node:24-alpine AS build
WORKDIR /repo
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_OUTPUT=standalone
COPY --from=deps /repo/node_modules ./node_modules
COPY --from=deps /repo/apps/web/node_modules* ./apps/web/node_modules
COPY . .
ARG NEXT_PUBLIC_AUTH_PROVIDERS_UI
ARG NEXT_PUBLIC_SUPPORT_EMAIL
RUN npm run build -w @anv/web

FROM node:24-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /repo/apps/web/.next/standalone ./
COPY --from=build --chown=app:app /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=app:app /repo/apps/web/public ./apps/web/public
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD wget -qO- http://127.0.0.1:3000/ >/dev/null || exit 1
CMD ["node", "apps/web/server.js"]
