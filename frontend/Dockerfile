# Wellness CRM web: static files + reverse proxy to the API. Runs as a non-root user.
FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY frontend/index.html frontend/app.js frontend/app.css /usr/share/nginx/html/
EXPOSE 8080
