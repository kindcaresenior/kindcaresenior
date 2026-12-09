<?php

namespace Database\Seeders;

use App\Enums\Status;
use App\Enums\UserRole;
use App\Models\Facility;
use App\Models\User;
use App\Rules\PlaintextPassword;
use App\Rules\StrongPassword;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Validator;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        $admin_email = env('ADMIN_EMAIL', '[EMAIL_ADDRESS]');
        $admin_password = env('ADMIN_PASSWORD', '[EMAIL_PASSWORD]');
        Validator::validate(['password' => $admin_password], ['password' => ['required', 'string', new StrongPassword, new PlaintextPassword]]);
        $facility = Facility::factory()->create([
            'name' => 'Kalea Senior',
            'address' => 'Rua das Flores, 123',
            'city' => 'São Paulo',
            'state' => 'SP',
            'zip' => '01516-001',
            'phone' => '(11) 99999-9999',
            'cnpj' => '00000000000191',
            'email' => $admin_email,
        ]);

        // Create admin user
        $admin = User::create([
            'name' => 'Administrador',
            'email' => $admin_email,
            'password' => $admin_password,
            'facility_id' => $facility->id,
            'status' => Status::Active,
            'email_verified_at' => now(),
            ...User::temporaryPasswordAttributes(),
        ]);

        $admin->assignRole(UserRole::Admin->value);
    }
}
