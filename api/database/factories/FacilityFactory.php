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
        $base = fake()->unique()->numerify('############');
        $first = self::cnpjCheckDigit($base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
        $second = self::cnpjCheckDigit($base.$first, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);

        return [
            'name' => fake()->company(),
            'cnpj' => $base.$first.$second,
            'address' => fake()->streetAddress(),
            'city' => fake()->city(),
            'state' => fake()->randomElement(['SP', 'RJ', 'MG', 'RS']),
            // Fit the string(20) column: Faker's en_US phoneNumber() can add an extension.
            'phone' => fake()->numerify('(##) #####-####'),
            // Fit the string(9) column: Faker's postcode() can return 10 characters.
            'zip' => fake()->numerify('#####-###'),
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

    /** @param list<int> $weights */
    private static function cnpjCheckDigit(string $value, array $weights): int
    {
        $sum = 0;
        foreach ($weights as $index => $weight) {
            $sum += ((int) $value[$index]) * $weight;
        }

        $remainder = $sum % 11;

        return $remainder < 2 ? 0 : 11 - $remainder;
    }
}
