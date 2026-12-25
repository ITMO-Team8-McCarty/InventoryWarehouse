FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig*.json vite.config.ts ./
COPY public ./public
COPY src ./src
RUN npm run build

FROM alpine:3.23
COPY --from=build /app/dist /dist
CMD ["cp", "-R", "/dist/.", "/web/"]
