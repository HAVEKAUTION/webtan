# Webtan server + web client in one container (docs/DEPLOY.md). Works on any host that runs containers.
FROM node:24-slim
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile && pnpm build
ENV NODE_ENV=production \
    PORT=8080 \
    PUBLIC=1 \
    LOG_DIR=/data/logs \
    DATA_DIR=/data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://localhost:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Run as the image's unprivileged "node" user, not root (docs/HOSTING_SECURITY.md, D183): a break-in lands with no
# special rights. Started with tsx directly, so nothing is fetched at start-up. /data is chowned by deploy/setup.sh.
WORKDIR /app/apps/server
USER node
CMD ["/app/node_modules/.bin/tsx", "src/main.ts"]
