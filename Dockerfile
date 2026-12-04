FROM dunglas/frankenphp:php8.3-alpine@sha256:b5ef57c2de9f02adc6ab1eab10fe1ac7a4c159d0ee6716d434e2f502d2a0f73e

# Install ekstensi PostgreSQL
RUN install-php-extensions pdo_pgsql pgsql

WORKDIR /app

# Salin Caddyfile konfigurasi
COPY Caddyfile /etc/caddy/Caddyfile

# Salin script entrypoint
COPY entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

# Hardening PHP (expose_php, error handling, session serializer)
COPY docker/php/security.ini /usr/local/etc/php/conf.d/zz-security.ini

# Salin seluruh source code
COPY . /app

EXPOSE 80 443 443/udp

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["frankenphp", "run", "--config", "/etc/caddy/Caddyfile"]
