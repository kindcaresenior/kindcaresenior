<?php

function corsConfigWith(?string $origins): array
{
    if ($origins === null) {
        unset($_SERVER['CORS_ALLOWED_ORIGINS'], $_ENV['CORS_ALLOWED_ORIGINS']);
    } else {
        $_SERVER['CORS_ALLOWED_ORIGINS'] = $_ENV['CORS_ALLOWED_ORIGINS'] = $origins;
    }

    return require config_path('cors.php');
}

afterEach(function () {
    unset($_SERVER['CORS_ALLOWED_ORIGINS'], $_ENV['CORS_ALLOWED_ORIGINS']);
});

it('reads the allowed origins from CORS_ALLOWED_ORIGINS', function () {
    expect(corsConfigWith(' https://app.example.com , https://admin.example.com ')['allowed_origins'])
        ->toBe(['https://app.example.com', 'https://admin.example.com']);
});

it('allows any origin when the variable is not set', function () {
    expect(corsConfigWith(null)['allowed_origins'])->toBe(['*']);
});

it('answers the preflight only for an allowed origin', function () {
    config(['cors.allowed_origins' => ['https://app.example.com']]);

    $this->call('OPTIONS', '/api/login', server: [
        'HTTP_ORIGIN' => 'https://app.example.com',
        'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST',
    ])->assertHeader('Access-Control-Allow-Origin', 'https://app.example.com');

    // With a single allowed origin the header always names that origin; the
    // browser then refuses any other one.
    $other = $this->call('OPTIONS', '/api/login', server: [
        'HTTP_ORIGIN' => 'https://evil.example.com',
        'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST',
    ]);
    expect($other->headers->get('Access-Control-Allow-Origin'))->not->toBe('https://evil.example.com')
        ->not->toBe('*');
});
