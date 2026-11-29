# Image de production ZESTO : compile le front, puis sert front + API avec Node 22.
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY server ./server
COPY shared ./shared
COPY scripts ./scripts
# Mots de passe, abonnements push et état des notifications : volume persistant
ENV DATA_DIR=/app/data
VOLUME /app/data
# Exécution sans les droits root
RUN mkdir -p /app/data && chown -R node:node /app/data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:3000/api/me >/dev/null 2>&1 || [ $? -eq 8 ]
CMD ["npx", "tsx", "server/index.ts"]
