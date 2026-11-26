<?php

namespace Database\Factories;

use App\Enums\Status;
use App\Models\Employee;
use App\Models\EmployeePosition;
use App\Models\Facility;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Employee>
 */
class EmployeeFactory extends Factory
{
    public function definition(): array
    {
        return [
            'facility_id' => Facility::factory(),
            'user_id' => null,
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'cpf' => fake()->unique()->numerify('###########'),
            'phone' => null,
            'birth_date' => fake()->date(max: 'now'),
            'admission_date' => null,
            'position_id' => EmployeePosition::factory(),
            'status' => Status::Active,
            'registry' => null,
            'wing_id' => null,
            'photo_url' => null,
        ];
    }

    public function inactive(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => Status::Inactive,
        ]);
    }
}
