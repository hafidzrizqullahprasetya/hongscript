FROM node:26.15.1-alpine AS builder
WORKDIR /app
RUN npm install --global pnpm@12.21.0 --no-audit --no-fund
COPY desktop/package.json desktop/pnpm-lock.yaml desktop/pnpm-workspace.yaml desktop/
RUN pnpm --dir desktop install --frozen-lockfile --no-runtime
COPY assets/app-icon.png assets/app-icon.png
COPY assets/fonts/Cousine-Regular.ttf assets/fonts/
COPY desktop/ desktop/
RUN pnpm --dir desktop run web

FROM nginx:1.27-alpine
COPY deploy/web.conf /etc/nginx/conf.d/default.conf
COPY assets/fonts/OFL.txt /usr/share/nginx/html/assets/fonts/OFL.txt
COPY --from=builder /app/desktop/dist/index.html /app/desktop/dist/icon.png /app/desktop/dist/app.webmanifest /app/desktop/dist/offline.js /usr/share/nginx/html/
COPY --from=builder /app/desktop/dist/assets/ /usr/share/nginx/html/assets/
