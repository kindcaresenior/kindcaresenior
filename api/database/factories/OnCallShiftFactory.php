<?php

namespace Database\Factories;

use App\Models\EmergencyContact;
use App\Models\Facility;
use App\Models\OnCallShift;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<OnCallShift>
 */
class OnCallShiftFactory extends Factory
{
    protected $model = OnCallShift::class;

    public function definition(): array
    {
        return [
            'facility_id' => Facility::factory(),
            // The doctor always belongs to the shift's facility.
            'emergency_contact_id' => fn (array $attributes) => EmergencyContact::factory()
                ->onCallDoctor()
                ->create(['facility_id' => $attributes['facility_id']])
                ->id,
            'user_id' => null,
            'starts_at' => '2026-11-21 07:00:00',
            'ends_at' => '2026-11-21 19:00:00',
        ];
    }
}
