FROM node:24-bookworm-slim AS base
WORKDIR /app
FROM base AS build
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build
FROM base AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/* && install -d -o node -g node /data && touch /data/.initialized && chown node:node /data/.initialized
ENV XDG_CACHE_HOME=/tmp/cache NODE_ENV=production DATA_DIR=/data PORT=5183 BIND_CONTAINER=1
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY server/ ./server/
COPY ops/ ./ops/
USER node
EXPOSE 5183
CMD ["node","server/container.mjs"]

