FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY server/ ./server/
COPY src/backend/ ./src/backend/
COPY src/lib/ ./src/lib/
USER node
CMD ["node", "server/index.mjs"]
