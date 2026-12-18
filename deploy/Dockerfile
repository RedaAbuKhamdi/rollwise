# The build stage runs on the builder's own processor. Its output is plain JavaScript,
# so building images for another processor type needs no slow emulation for this part.
FROM --platform=$BUILDPLATFORM node:26.15.1-slim AS build
WORKDIR /app
RUN npm install -g pnpm@12.29.0
COPY . .
RUN pnpm install --frozen-lockfile && pnpm build

FROM node:26.15.1-slim AS service
ARG SERVICE
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 NODE_OPTIONS="--max-old-space-size=128 --enable-source-maps"
WORKDIR /app
COPY --from=build /app/dist/${SERVICE}/ ./
USER node
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --start-interval=2s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/health/ready').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "main.cjs"]

FROM service AS gateway
ENV WEB_ROOT=/app/web
COPY --from=build /app/apps/web/dist/ ./web/
