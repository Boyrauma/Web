FROM node:22.24.0-alpine AS build
RUN apk --no-cache upgrade && apk info -e 'musl>=1.2.6-r9'
WORKDIR /app
ARG VITE_BASE_PATH=/
ENV VITE_BASE_PATH=${VITE_BASE_PATH}

COPY package.json package-lock.json ./
COPY apps/frontend/package.json ./apps/frontend/package.json
COPY apps/admin/package.json ./apps/admin/package.json
COPY apps/backend/package.json ./apps/backend/package.json
RUN npm ci --workspace @dinhdung/admin --include-workspace-root

COPY apps/admin ./apps/admin
WORKDIR /app/apps/admin
RUN npm run build

FROM nginx:1.30.9-alpine
RUN apk --no-cache upgrade && apk info -e 'musl>=1.2.6-r5'
COPY --from=build /app/apps/admin/dist /usr/share/nginx/html
COPY infra/nginx/admin.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
