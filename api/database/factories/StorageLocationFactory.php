<?php

namespace Database\Factories;

use App\Models\Facility;
use App\Models\StorageLocation;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<StorageLocation>
 */
class StorageLocationFactory extends Factory
{
    protected $model = StorageLocation::class;

    public function definition(): array
    {
        return [
            'facility_id' => Facility::factory(),
            'name' => fake()->words(3, true),
            'code' => 'loc_'.fake()->unique()->bothify('???'),
            'description' => fake()->sentence(),
            'icon' => 'shelves',
            'is_active' => true,
        ];
    }

    public function inactive(): static
    {
        return $this->state(fn (array $attributes) => [
            'is_active' => false,
        ]);
    }
}
