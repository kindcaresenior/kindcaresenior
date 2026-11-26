<?php

namespace Database\Factories;

use App\Models\Resident;
use Illuminate\Database\Eloquent\Factories\Factory;

class VitalSignFactory extends Factory
{
    public function definition(): array
    {
        $systolic = fake()->numberBetween(100, 150);

        return [
            'resident_id' => Resident::factory(),
            'nursing_note_id' => null,
            'recorded_by' => null,
            'measured_at' => now(),
            'systolic_pressure' => $systolic,
            'diastolic_pressure' => $systolic - fake()->numberBetween(30, 50),
            'heart_rate' => fake()->numberBetween(55, 100),
            'temperature' => fake()->randomFloat(1, 35.5, 37.5),
            'oxygen_saturation' => fake()->numberBetween(92, 100),
            'respiratory_rate' => fake()->numberBetween(12, 20),
            'blood_glucose' => fake()->numberBetween(70, 140),
        ];
    }
}
