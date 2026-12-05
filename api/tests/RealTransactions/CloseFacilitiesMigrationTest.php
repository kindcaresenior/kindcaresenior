<?php

use App\Models\Facility;
use App\Models\User;
use Illuminate\Support\Facades\DB;

// The migration changes the schema, so it runs with real migrations: each test
// goes back to the schema before it, inserts legacy rows and migrates again.

function closeFacilitiesMigration(): object
{
    return require database_path('migrations/2026_12_05_000001_close_facilities_with_closed_at.php');
}

function legacyFacility(string $name, ?string $deletedAt): int
{
    return DB::table('facilities')->insertGetId([
        'name' => $name, 'status' => 'active', 'deleted_at' => $deletedAt, 'created_at' => now(), 'updated_at' => now(),
    ]);
}

it('closes the facilities deleted before it from the same moment', function () {
    $migration = closeFacilitiesMigration();
    $migration->down();
    $open = legacyFacility('Open home', null);
    $deleted = legacyFacility('Deleted home', '2026-12-01 10:00:00');
    // Former links do not keep a deleted facility in use.
    DB::table('users')->insert([
        'name' => 'Former nurse', 'email' => 'former@example.com', 'password' => 'x',
        'facility_id' => $deleted, 'status' => 'inactive', 'created_at' => now(), 'updated_at' => now(),
    ]);

    $migration->up();

    expect(Facility::find($open)->closed_at)->toBeNull()
        ->and(Facility::find($deleted)->closed_at->toDateTimeString())->toBe('2026-12-01 10:00:00');
});

it('refuses to migrate while a deleted facility still has active links', function () {
    $migration = closeFacilitiesMigration();
    $migration->down();
    $deleted = legacyFacility('Deleted home', '2026-12-01 10:00:00');
    $userId = DB::table('users')->insertGetId([
        'name' => 'Still active', 'email' => 'active@example.com', 'password' => 'x',
        'facility_id' => $deleted, 'status' => 'active', 'created_at' => now(), 'updated_at' => now(),
    ]);

    expect(fn () => $migration->up())
        ->toThrow(RuntimeException::class, "#{$deleted} Deleted home");

    // Nothing changed: regularizing the link lets it migrate.
    DB::table('users')->where('id', $userId)->update(['status' => 'inactive']);
    $migration->up();
    expect(User::find($userId)->facility->closed_at)->not->toBeNull();
});
