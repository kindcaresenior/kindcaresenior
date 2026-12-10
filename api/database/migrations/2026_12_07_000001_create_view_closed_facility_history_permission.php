<?php

use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;

/**
 * Permission to read the nursing evolutions of closed facilities (TASK-768a).
 * It is always granted directly to an admin user, never to a role.
 */
return new class extends Migration
{
    private const PERMISSION = 'view closed facility history';

    public function up(): void
    {
        Permission::findOrCreate(self::PERMISSION, 'web');

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        Permission::query()->where('name', self::PERMISSION)->where('guard_name', 'web')->delete();

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
