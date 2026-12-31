FROM node:22.24.0-alpine AS build
RUN apk --no-cache upgrade && apk info -e 'musl>=1.2.6-r9'
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/frontend/package.json ./apps/frontend/package.json
COPY apps/admin/package.json ./apps/admin/package.json
COPY apps/backend/package.json ./apps/backend/package.json
RUN npm ci --workspace @dinhdung/frontend --include-workspace-root

COPY apps/frontend ./apps/frontend
WORKDIR /app/apps/frontend
RUN npm run build

FROM nginx:1.30.9-alpine
RUN apk --no-cache upgrade && apk info -e 'musl>=1.2.6-r5'
COPY --from=build /app/apps/frontend/dist /usr/share/nginx/html
COPY infra/nginx/frontend.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
