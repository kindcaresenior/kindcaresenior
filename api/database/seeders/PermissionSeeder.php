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
            Role::create(['name' => $role->value]);
        }

        /*

         Role::create(['name' => 'admin']);
        Role::create(['name' => 'nurse']);
        Role::create(['name' => 'caregiver']);
        Role::create(['name' => 'familiar']);

        */

    }
}
