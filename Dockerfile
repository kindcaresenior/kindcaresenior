FROM php:8.3-cli-alpine

# Install system dependencies and php build tools
RUN apk add --no-cache \
        bash curl git unzip zip \
        icu-libs icu-data-full \
        libpng libjpeg-turbo freetype \
        libxml2 libzip oniguruma sqlite-libs \
    # Dependências de build (removidas no final)
    && apk add --no-cache --virtual .build-deps \
        $PHPIZE_DEPS \
        icu-dev libpng-dev libjpeg-turbo-dev freetype-dev \
        libxml2-dev libzip-dev oniguruma-dev sqlite-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install -j$(nproc) \
        bcmath gd intl opcache pdo_mysql pdo_sqlite zip \
    && pecl install redis \
    && docker-php-ext-enable redis \
    && apk del .build-deps \
    && php -m | grep -q intl   # falha o build se o intl não carregar

# Install Composer
COPY --from=composer:2.9 /usr/bin/composer /usr/bin/composer

# Set working directory
WORKDIR /var/www

# Copy application files
COPY api/ /var/www/

# Create standard folders if they don't exist
RUN mkdir -p bootstrap/cache storage/framework/sessions storage/framework/views storage/framework/caches storage/logs

# Install composer packages (excluding dev dependencies for production)
RUN composer install --no-dev --optimize-autoloader --no-interaction

# Set proper permissions for Laravel directories
RUN chmod -R 777 bootstrap/cache storage

# Expose default port
ENV PORT=8000
EXPOSE 8000

# Start PHP built-in server using the Render PORT environment variable
CMD php artisan serve --host=0.0.0.0 --port=$PORT
