FROM nginx:1.27-alpine
COPY deploy/web.conf /etc/nginx/conf.d/default.conf
COPY desktop/dist/index.html desktop/dist/icon.png desktop/dist/app.webmanifest desktop/dist/offline.js /usr/share/nginx/html/
COPY desktop/dist/assets/ /usr/share/nginx/html/assets/
