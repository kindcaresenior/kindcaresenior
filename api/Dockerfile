FROM php:8.3-cli-alpine

# Install system dependencies and php build tools
RUN apk add --no-cache \
    bash \
    curl \
    libpng-dev \
    libjpeg-turbo-dev \
    libwebp-dev \
    libxml2-dev \
    zip \
    unzip \
    git \
    $PHPIZE_DEPS

# Install PHP extensions
RUN docker-php-ext-configure gd --with-jpeg --with-webp \
    && docker-php-ext-install pdo_mysql bcmath gd

# Install phpredis extension
RUN pecl install redis && docker-php-ext-enable redis

# Clean up build dependencies
RUN apk del $PHPIZE_DEPS

# Set working directory
WORKDIR /var/www

# Expose port 8000
EXPOSE 8000

# Start PHP built-in server
CMD ["php", "artisan", "serve", "--host=0.0.0.0", "--port=8000"]
