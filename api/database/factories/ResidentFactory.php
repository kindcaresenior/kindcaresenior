<?php

namespace Database\Factories;

use App\Models\Resident;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\DB;

/**
 * @extends Factory<Resident>
 */
class ResidentFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $faker = \Faker\Factory::create('pt_BR');

        return [
            'facility_id' => DB::table('facilities')->value('id') ?? null,
            'name' => $faker->name,
            'birth_date' => $faker->date('Y-m-d', 'now'),
            'cpf' => $faker->cpf(false),
            'admission_date' => $faker->date('Y-m-d', 'now'),
            'discharge_date' => $faker->optional()->date('Y-m-d'),
            'room' => $faker->optional()->randomElement(['101', '102', '103', '104', '105', '201', '202', '203']),
            'status' => 'active',
            'care_status' => 'stable',
            'photo_url' => null,
            'emergency_contact_name' => $faker->name,
            'emergency_contact_phone' => $faker->phoneNumber,
        ];
    }
}
