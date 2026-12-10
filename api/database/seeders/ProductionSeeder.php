<?php

namespace Database\Seeders;

use App\Enums\Status;
use App\Enums\UserRole;
use App\Models\Facility;
use App\Models\User;
use App\Rules\PlaintextPassword;
use App\Rules\StrongPassword;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use RuntimeException;

/**
 * Base data for a real installation: roles, reference catalogs, the first
 * facility and its admin. No factories (Faker is a dev dependency, absent with
 * `composer install --no-dev`) and no demo records. Safe to run again.
 */
class ProductionSeeder extends Seeder
{
    public function run(): void
    {
        $email = config('app.admin.email');
        $password = config('app.admin.password');

        if (blank($email) || blank($password)) {
            throw new RuntimeException('Set ADMIN_EMAIL and ADMIN_PASSWORD to create the first admin.');
        }

        $this->call([
            PermissionSeeder::class,
            EmployeePositionSeeder::class,
            AllergySeeder::class,
        ]);

        // One transaction: the user and its role are saved together.
        DB::transaction(function () use ($email, $password) {
            $admin = User::query()->where('email', $email)->first();

            if ($admin === null) {
                Validator::validate(['password' => $password], ['password' => ['required', 'string', new StrongPassword, new PlaintextPassword]]);

                $facility = Facility::query()->operational()->firstOrCreate(
                    ['name' => config('app.admin.facility_name')],
                    ['email' => $email],
                );

                $admin = User::query()->create([
                    'name' => 'Administrador',
                    'email' => $email,
                    'password' => $password,
                    'facility_id' => $facility->id,
                    'status' => Status::Active,
                    'email_verified_at' => now(),
                    ...User::temporaryPasswordAttributes(),
                ]);
            }

            $admin->assignRole(UserRole::Admin->value);
        });
    }
}
