<?php

namespace Database\Factories;

use App\Models\Facility;
use App\Models\StaffScheduleCycle;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<StaffScheduleCycle>
 */
class StaffScheduleCycleFactory extends Factory
{
    protected $model = StaffScheduleCycle::class;

    public function definition(): array
    {
        return [
            'facility_id' => Facility::factory(),
            'user_id' => fn (array $attributes) => User::factory()
                ->create(['facility_id' => $attributes['facility_id']])
                ->id,
            'cycle_weeks' => 1,
            'anchor_date' => null,
        ];
    }

    /** 12x36 needs a 2-week cycle; the anchor is the Sunday starting week A. */
    public function twelveByThirtySix(string $anchorDate = '2026-11-15'): static
    {
        return $this->state(fn () => ['cycle_weeks' => 2, 'anchor_date' => $anchorDate]);
    }
}
