# Web app (apps/web) for self-hosting on Coolify (Oracle ARM64). Vercel ignores this file.
# Only the web + core workspaces are installed; Expo (apps/mobile) is skipped.
FROM node:24-alpine AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY packages/core/package.json packages/core/
COPY apps/mobile/package.json apps/mobile/
# Every layer stays in the server's build cache until the nightly cleanup, so nothing is left in one that no later step reads.
RUN npm ci -w @anv/web -w @anv/core --include-workspace-root --no-audit --no-fund && rm -rf /root/.npm

# From deps rather than COPY --from=deps: that would store node_modules a second time.
FROM deps AS build
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_OUTPUT=standalone
COPY . .
ARG NEXT_PUBLIC_AUTH_PROVIDERS_UI
ARG NEXT_PUBLIC_SUPPORT_EMAIL
ARG NEXT_PUBLIC_RECIPE_IMAGE_BASE
RUN npm run build -w @anv/web && rm -rf apps/web/.next/cache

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
