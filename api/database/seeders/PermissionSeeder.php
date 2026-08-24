<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Role;

class PermissionSeeder extends Seeder
{
    public function run(): void
    {
        Role::create(['name' => 'admin']);
        Role::create(['name' => 'nurse']);
        Role::create(['name' => 'caregiver']);
        Role::create(['name' => 'familiar']);
    }
}