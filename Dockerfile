# Busy Bee Studio — production image (API + Angular SSR website + admin portal)
FROM node:24-alpine AS client
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build:all

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=4000
COPY package*.json ./
RUN npm ci --omit=dev
COPY server/ ./server/
COPY --from=client /app/client/dist ./client/dist
VOLUME ["/app/uploads"]
EXPOSE 4000
CMD ["node", "server/index.mjs"]
