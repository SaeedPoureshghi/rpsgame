# Builds the web app and serves it with nginx. In Coolify, set the base directory to /web.
FROM node:22-alpine AS build
WORKDIR /app
RUN npm install -g pnpm@8.14.1
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# Public address of the site, used by the link preview tags. No trailing slash.
ARG VITE_SITE_URL=https://rpsgame.pages.dev
# Optional private RPC endpoint. It is visible to anyone who visits the site.
ARG VITE_RPC_URL=
RUN VITE_SITE_URL="$VITE_SITE_URL" VITE_RPC_URL="$VITE_RPC_URL" pnpm build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
