<?php

namespace Database\Factories;

use App\Enums\PrescriptionRoute;
use App\Enums\PrescriptionStatus;
use App\Models\Medication;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\DB;

/**
 * @extends Factory<Prescription>
 */
class PrescriptionFactory extends Factory
{
    protected $model = Prescription::class;

    public function definition(): array
    {
        return [
            'resident_id' => Resident::inRandomOrder()->first()?->id ?? DB::table('residents')->value('id'),
            'medication_id' => Medication::inRandomOrder()->first()?->id ?? DB::table('medications')->value('id'),
            'author_id' => User::inRandomOrder()->first()?->id ?? DB::table('users')->value('id'),
            'prescribing_doctor' => fake()->optional()->name(),
            'dosage' => fake()->randomElement(['50mg', '100mg', '10 UI', '5ml', '1 comprimido']),
            'route' => fake()->randomElement(PrescriptionRoute::values()),
            'frequency_times' => fake()->randomElement([
                ['08:00', '20:00'],
                ['06:00', '12:00', '18:00', '00:00'],
                ['08:00'],
                ['12:00', '18:00'],
            ]),
            'start_date' => fake()->dateTimeBetween('-30 days', 'now')->format('Y-m-d'),
            'end_date' => fake()->optional(0.3)->dateTimeBetween('now', '+60 days')?->format('Y-m-d'),
            'instructions' => fake()->optional()->sentence(),
            'status' => fake()->randomElement(PrescriptionStatus::values()),
        ];
    }
}
