FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/client/package.json apps/client/package.json
COPY apps/desktop/package.json apps/desktop/package.json
COPY packages/domain/package.json packages/domain/package.json
COPY scripts/patch-dependencies.cjs scripts/patch-dependencies.cjs
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1
RUN npm ci
COPY apps/client apps/client
COPY packages/domain packages/domain
COPY scripts/build-service-worker.mjs scripts/build-service-worker.mjs
ARG EXPO_PUBLIC_SUPABASE_URL
ARG EXPO_PUBLIC_SUPABASE_ANON_KEY
ARG EXPO_PUBLIC_WEB_URL
ENV EXPO_PUBLIC_SUPABASE_URL=$EXPO_PUBLIC_SUPABASE_URL
ENV EXPO_PUBLIC_SUPABASE_ANON_KEY=$EXPO_PUBLIC_SUPABASE_ANON_KEY
ENV EXPO_PUBLIC_WEB_URL=$EXPO_PUBLIC_WEB_URL
RUN npm run build:web
FROM nginx:alpine
COPY infra/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/client/dist /usr/share/nginx/html
EXPOSE 8080
