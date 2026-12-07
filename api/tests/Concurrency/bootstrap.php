<?php

/**
 * Shared bootstrap of the MySQL concurrency harness.
 *
 * This is NOT part of the Pest suite: tests/Pest.php applies RefreshDatabase or
 * DatabaseMigrations to every test, and both run migrate:fresh, which would wipe
 * whatever MySQL database they point at. The
 * harness therefore refuses to run unless CONCURRENCY_DB_DATABASE names a
 * dedicated scratch database, and it double-checks the database the
 * application actually connected to. The name must contain "concurrency". A
 * host that does not let you choose the name (shared hosting) is accepted
 * only when CONCURRENCY_DB_CONFIRM_WIPE repeats the exact database name.
 */

use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;

require __DIR__.'/../../vendor/autoload.php';

function concurrency_boot()
{
    $database = getenv('CONCURRENCY_DB_DATABASE');

    if (! is_string($database) || $database === '' || ! concurrency_scratch_name($database)) {
        fwrite(STDERR, "Refusing to run: set CONCURRENCY_DB_DATABASE to a scratch database whose name contains \"concurrency\",\n"
            ."or confirm another scratch database by repeating its name in CONCURRENCY_DB_CONFIRM_WIPE. Every table in it is dropped.\n");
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

    if ($connected !== $database || ! concurrency_scratch_name($connected)) {
        fwrite(STDERR, "Refusing to run: connected to \"{$connected}\", expected the scratch database \"{$database}\".\n");
        exit(2);
    }

    // The configured name is not enough: ask the server which database the
    // write connection (the one migrate:fresh and every write use) selected.
    $selected = DB::connection()->getPdo()->query('SELECT DATABASE()')->fetchColumn();

    if ($selected !== $database) {
        fwrite(STDERR, 'Refusing to run: the write connection selected '.json_encode($selected).", expected \"{$database}\".\n");
        exit(2);
    }

    return $app;
}

/** A scratch database: "concurrency" in its name, or its name confirmed for wiping. */
function concurrency_scratch_name(string $database): bool
{
    return str_contains($database, 'concurrency') || getenv('CONCURRENCY_DB_CONFIRM_WIPE') === $database;
}
