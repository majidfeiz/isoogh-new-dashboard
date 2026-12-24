# Multi-stage build for Vite + React
# Use debian-based image (glibc) to avoid rollup musl optional dependency issues
FROM node:24-bookworm-slim AS builder
WORKDIR /app

# Install dependencies (tolerate peer deps from template)
COPY package.json package-lock.json* yarn.lock* ./
ENV NPM_CONFIG_LEGACY_PEER_DEPS=true
# Hamravesh mirror for npm registry
ENV NPM_CONFIG_REGISTRY=https://repo.hmirror.ir/npm

RUN if [ -f package-lock.json ]; then npm install; elif [ -f yarn.lock ]; then yarn install --frozen-lockfile; else npm install; fi



# Ensure rollup native binary and CKEditor watchdog are present
RUN npm install --no-save --legacy-peer-deps @rollup/rollup-linux-x64-gnu@4.52.5 @ckeditor/ckeditor5-watchdog@40.1.0

# Build
COPY . .
ARG VITE_API_BASE_URL=https://apiv2.isoogh.ir
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
RUN npm run build

# Serve with nginx
FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY docker-entrypoint.sh /docker-entrypoint.d/40-runtime-env.sh
COPY --from=builder /app/dist /usr/share/nginx/html
ENV VITE_API_BASE_URL=https://apiv2.isoogh.ir
RUN chmod +x /docker-entrypoint.d/40-runtime-env.sh
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
