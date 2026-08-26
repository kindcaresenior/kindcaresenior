<?php

namespace Database\Factories;

use App\Enums\Status;
use App\Models\Facility;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Facility>
 */
class FacilityFactory extends Factory
{
    public function definition(): array
    {
        return [
            'name' => fake()->company(),
            'cnpj' => fake()->unique()->numerify('##.###.###/####-##'),
            'address' => fake()->streetAddress(),
            'city' => fake()->city(),
            'state' => fake()->randomElement(['SP', 'RJ', 'MG', 'RS']),
            'phone' => fake()->phoneNumber(),
            'zip' => fake()->postcode(),
            'email' => fake()->unique()->safeEmail(),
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
