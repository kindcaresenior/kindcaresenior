<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Cross-Origin Resource Sharing (CORS) Configuration
    |--------------------------------------------------------------------------
    |
    | Here you may configure your settings for cross-origin resource sharing
    | or "CORS". This determines what cross-origin operations may execute
    | in web browsers. You are free to adjust these settings as needed.
    |
    | To learn more: https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS
    |
    */

    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    // Comma-separated list in production (the SPA origin); `*` when unset.
    'allowed_origins' => array_values(array_filter(array_map(
        'trim',
        explode(',', (string) env('CORS_ALLOWED_ORIGINS', '*')),
    ))),

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    // The SPA downloads report CSVs through axios (Bearer token, not a link),
    // so the browser must expose Content-Disposition for it to read the file
    // name the API sends (e.g. resident-evolution-17-2026-11-25.csv). Retry-After feeds the countdown to resend the login code.
    'exposed_headers' => ['Content-Disposition', 'Retry-After'],

    'max_age' => 0,

    'supports_credentials' => false,

];
