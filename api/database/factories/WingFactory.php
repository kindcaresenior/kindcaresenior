<?php

namespace Database\Factories;

use App\Enums\Status;
use App\Enums\WingType;
use App\Models\Facility;
use App\Models\Wing;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Wing>
 */
class WingFactory extends Factory
{
    protected $model = Wing::class;

    public function definition(): array
    {
        return [
            'facility_id' => Facility::factory(),
            'name' => fake()->unique()->words(3, true),
            'description' => null,
            'floor' => null,
            'type' => WingType::Wing,
            'status' => Status::Active,
        ];
    }

    public function inactive(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => Status::Inactive,
        ]);
    }
}
