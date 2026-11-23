<?php

namespace Database\Factories;

use App\Enums\HealthRecordCategory;
use App\Enums\HealthRecordStatus;
use App\Models\HealthRecord;
use App\Models\Resident;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class HealthRecordFactory extends Factory
{
    protected $model = HealthRecord::class;

    public function definition(): array
    {
        return [
            'resident_id' => Resident::factory(),
            'author_id' => User::factory(),
            'category' => HealthRecordCategory::Diagnosis->value,
            'condition' => fake()->randomElement([
                'Hipertensão',
                'Diabetes tipo 2',
                'Asma',
                'Artrite',
            ]),
            'description' => fake()->sentence(),
            'diagnosed_at' => fake()->dateTimeBetween('-5 years', 'now')->format('Y-m-d'),
            'status' => fake()->randomElement(HealthRecordStatus::values()),
        ];
    }
}
