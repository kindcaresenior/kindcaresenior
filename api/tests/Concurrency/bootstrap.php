<?php

/**
 * Shared bootstrap of the MySQL concurrency harness.
 *
 * This is NOT part of the Pest suite: tests/Pest.php applies RefreshDatabase or
 * DatabaseMigrations to every test, and both run migrate:fresh, which would wipe
 * whatever MySQL database they point at. The
 * harness therefore refuses to run unless CONCURRENCY_DB_DATABASE names a
 * dedicated scratch database (the name must contain "concurrency"), and it
 * double-checks the database the application actually connected to.
 */

use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;

require __DIR__.'/../../vendor/autoload.php';

function concurrency_boot()
{
    $database = getenv('CONCURRENCY_DB_DATABASE');

    if (! is_string($database) || ! str_contains($database, 'concurrency')) {
        fwrite(STDERR, "Refusing to run: set CONCURRENCY_DB_DATABASE to a scratch database whose name contains \"concurrency\".\n");
        exit(2);
    }

    $overrides = [
        'APP_ENV' => 'testing',
        'DB_CONNECTION' => 'mysql',
        'DB_DATABASE' => $database,
        'QUEUE_CONNECTION' => 'sync',
        'CACHE_STORE' => 'array',
        'SESSION_DRIVER' => 'array',
    ];

    foreach ($overrides as $key => $value) {
        putenv("$key=$value");
        $_ENV[$key] = $value;
        $_SERVER[$key] = $value;
    }

    $app = require __DIR__.'/../../bootstrap/app.php';
    $app->make(Kernel::class)->bootstrap();

    $connected = DB::connection()->getDatabaseName();

    if ($connected !== $database || ! str_contains($connected, 'concurrency')) {
        fwrite(STDERR, "Refusing to run: connected to \"{$connected}\", expected the scratch database \"{$database}\".\n");
        exit(2);
    }

    return $app;
}
