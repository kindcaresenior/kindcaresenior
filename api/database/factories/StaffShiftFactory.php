<?php

namespace Database\Factories;

use App\Enums\ShiftBlockType;
use App\Models\Facility;
use App\Models\StaffShift;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<StaffShift>
 */
class StaffShiftFactory extends Factory
{
    protected $model = StaffShift::class;

    public function definition(): array
    {
        return [
            'facility_id' => Facility::factory(),
            // The scheduled employee always belongs to the shift's facility.
            'user_id' => fn (array $attributes) => User::factory()
                ->create(['facility_id' => $attributes['facility_id']])
                ->id,
            'day_of_week' => fake()->numberBetween(0, 6),
            'week_index' => 0,
            'start_time' => '07:00:00',
            'end_time' => '15:00:00',
            'block_type' => ShiftBlockType::Work,
            'is_active' => true,
            'notes' => null,
        ];
    }

    public function break(): static
    {
        return $this->state(fn () => [
            'start_time' => '12:00:00',
            'end_time' => '13:00:00',
            'block_type' => ShiftBlockType::Break,
        ]);
    }

    public function inactive(): static
    {
        return $this->state(fn () => ['is_active' => false]);
    }
}
