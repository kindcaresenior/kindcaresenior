<?php

namespace Database\Factories;

use App\Models\PrescribedMeal;
use App\Models\PrescribedMealItem;
use Illuminate\Database\Eloquent\Factories\Factory;

class PrescribedMealItemFactory extends Factory
{
    protected $model = PrescribedMealItem::class;

    public function definition(): array
    {
        return [
            'prescribed_meal_id' => PrescribedMeal::factory(),
            'item_description' => fake()->sentence(4),
            'preparation_notes' => fake()->optional()->sentence(),
            'is_substitution' => fake()->boolean(),
        ];
    }
}
