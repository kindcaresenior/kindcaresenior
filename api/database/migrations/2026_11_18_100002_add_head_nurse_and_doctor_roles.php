<?php

use App\Enums\UserRole;
use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/** Databases seeded earlier do not have these roles yet. */
return new class extends Migration
{
    private const ROLES = [UserRole::HeadNurse->value, UserRole::Doctor->value];

    public function up(): void
    {
        foreach (self::ROLES as $role) {
            Role::findOrCreate($role);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        Role::query()->whereIn('name', self::ROLES)->delete();

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
