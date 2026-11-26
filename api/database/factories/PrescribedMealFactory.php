<?php

namespace Database\Factories;

use App\Enums\MealType;
use App\Models\NutritionalPrescription;
use App\Models\PrescribedMeal;
use Illuminate\Database\Eloquent\Factories\Factory;

class PrescribedMealFactory extends Factory
{
    protected $model = PrescribedMeal::class;

    public function definition(): array
    {
        return [
            'nutritional_prescription_id' => NutritionalPrescription::factory(),
            'meal_type' => fake()->randomElement(MealType::values()),
            'scheduled_time' => fake()->time('H:i'),
            'caregiver_instructions' => fake()->optional()->sentence(),
        ];
    }
}
