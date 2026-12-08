<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Policies\ReportPolicy;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

class PermissionSeeder extends Seeder
{
    public function run(): void
    {
        foreach (UserRole::cases() as $role) {
            // Some roles are also created by migrations.
            Role::findOrCreate($role->value);
        }

        // Also created by a migration. Granted directly to users only, never
        // to a role (reports:closed-history-access).
        Permission::findOrCreate(ReportPolicy::CLOSED_FACILITY_HISTORY_PERMISSION, 'web');

        /*

         Role::create(['name' => 'admin']);
        Role::create(['name' => 'nurse']);
        Role::create(['name' => 'caregiver']);
        Role::create(['name' => 'familiar']);

        */

    }
}
