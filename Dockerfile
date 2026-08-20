FROM php:8.3-cli-alpine

# Install system dependencies and php build tools
RUN apk add --no-cache \
    bash \
    curl \
    libpng-dev \
    libxml2-dev \
    zip \
    unzip \
    git \
    $PHPIZE_DEPS

# Install PHP extensions
RUN docker-php-ext-install pdo_mysql bcmath gd

# Install phpredis extension
RUN pecl install redis && docker-php-ext-enable redis

# Clean up build dependencies
RUN apk del $PHPIZE_DEPS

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
