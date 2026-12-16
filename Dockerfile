FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev
FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/backend ./backend
COPY package.json server.js limits.js ./
RUN mkdir /data && chown node:node /data
USER node
ENV DB_URL=file:/data/folio.db
EXPOSE 3000
CMD ["node","server.js","--production"]
