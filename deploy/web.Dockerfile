FROM node:24-alpine AS builder
WORKDIR /app
COPY desktop/package.json desktop/package-lock.json desktop/
RUN npm --prefix desktop ci --no-audit --no-fund
COPY assets/app-icon.png assets/app-icon.png
COPY desktop/ desktop/
RUN npm --prefix desktop run web

FROM nginx:1.27-alpine
COPY deploy/web.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/desktop/dist/index.html /app/desktop/dist/icon.png /app/desktop/dist/app.webmanifest /app/desktop/dist/offline.js /usr/share/nginx/html/
COPY --from=builder /app/desktop/dist/assets/ /usr/share/nginx/html/assets/
COPY --from=builder /app/desktop/dist/tutorial/ /usr/share/nginx/html/tutorial/
