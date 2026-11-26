<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Role;

class PermissionSeeder extends Seeder
{
    public function run(): void
    {
        foreach (UserRole::cases() as $role) {
            // Some roles are also created by migrations.
            Role::findOrCreate($role->value);
        }

        /*

         Role::create(['name' => 'admin']);
        Role::create(['name' => 'nurse']);
        Role::create(['name' => 'caregiver']);
        Role::create(['name' => 'familiar']);

        */

    }
}
