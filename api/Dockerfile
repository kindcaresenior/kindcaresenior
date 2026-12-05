FROM php:8.3-cli-alpine

# Install PHP extensions with the same runtime packages as the root image.
RUN apk add --no-cache \
        bash curl git unzip zip \
        icu-libs icu-data-full \
        libpng libjpeg-turbo freetype libwebp \
        libxml2 libzip oniguruma sqlite-libs \
    && apk add --no-cache --virtual .build-deps \
        $PHPIZE_DEPS \
        icu-dev libpng-dev libjpeg-turbo-dev freetype-dev libwebp-dev \
        libxml2-dev libzip-dev oniguruma-dev sqlite-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp \
    && docker-php-ext-install -j4 bcmath gd intl opcache pdo_mysql pdo_sqlite zip \
    && pecl install redis \
    && docker-php-ext-enable redis \
    && apk del .build-deps \
    && php --ri intl

COPY --from=composer:2.9 /usr/bin/composer /usr/bin/composer

# Set working directory
WORKDIR /var/www

# Expose port 8000
EXPOSE 8000

# Start PHP built-in server
CMD ["php", "artisan", "serve", "--host=0.0.0.0", "--port=8000"]
