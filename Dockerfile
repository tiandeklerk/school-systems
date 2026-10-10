# School Lines: a static site served by an unprivileged nginx.
# Build: docker build -t school-lines .
# Run:   docker run --rm -p 8080:8080 school-lines   → http://localhost:8080

# Stage 1: validate the country data before shipping it.
FROM node:22-alpine AS validate
WORKDIR /app
COPY site ./site
COPY scripts ./scripts
RUN node scripts/validate.mjs

# Stage 2: serve the static files.
FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=validate /app/site /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
