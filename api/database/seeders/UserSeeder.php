<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use App\Enums\UserRole;
use App\Models\Facility;
use App\Enums\Status;

class UserSeeder extends Seeder
{
    public function run():void  
    {
        $admin_email = env('ADMIN_EMAIL', '[EMAIL_ADDRESS]');
        $admin_password = env('ADMIN_PASSWORD', '[EMAIL_PASSWORD]');
        $facility = Facility::factory()->create([
            'name' => 'Kind Care Senior',
            'address' => 'Rua das Flores, 123',
            'city' => 'São Paulo',
            'state' => 'SP',
            'zip' => '01516-001',
            'phone' => '(11) 99999-9999',
            'cnpj' => '000.000.000/0001-90',
            'email' =>  $admin_email
        ]);
            
        // Create admin user
       $admin = User::create([
            'name' => 'Administrador',
            'email' => $admin_email,
            'password' => Hash::make($admin_password),
            'facility_id' => $facility->id,
            'status' => Status::Active,
            'email_verified_at' => now(),
        ]);

        $admin->assignRole(UserRole::Admin->value);
    }
}
