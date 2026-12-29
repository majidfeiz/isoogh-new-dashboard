# Multi-stage build for Vite + React
# Use debian-based image (glibc) to avoid rollup musl optional dependency issues
FROM node:24-bookworm-slim AS builder
WORKDIR /app

# Install dependencies (tolerate peer deps from template)
COPY package.json package-lock.json ./
ENV NPM_CONFIG_LEGACY_PEER_DEPS=true
# Hamravesh mirror for npm registry
ENV NPM_CONFIG_REGISTRY=https://repo.hmirror.ir/npm

RUN npm ci --include=dev --include=optional --no-audit --no-fund

# Build
COPY . .
ARG VITE_APP_DEFAULTAUTH=
ENV VITE_APP_DEFAULTAUTH=${VITE_APP_DEFAULTAUTH}
ARG VITE_API_BASE_URL=
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
RUN npm run build

# Serve with nginx
FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY docker-entrypoint.sh /docker-entrypoint.d/40-runtime-env.sh
COPY --from=builder /app/dist /usr/share/nginx/html
RUN chmod +x /docker-entrypoint.d/40-runtime-env.sh
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
