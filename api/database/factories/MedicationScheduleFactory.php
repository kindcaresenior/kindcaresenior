<?php

namespace Database\Factories;

use App\Enums\MedicationScheduleStatus;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use App\Models\Resident;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<MedicationSchedule>
 */
class MedicationScheduleFactory extends Factory
{
    protected $model = MedicationSchedule::class;

    public function definition(): array
    {
        return [
            'prescription_id' => Prescription::factory(),
            'resident_id' => Resident::factory(),
            'medication_id' => Medication::factory(),
            'scheduled_at' => fake()->dateTimeBetween('-7 days', '+7 days'),
            'status' => fake()->randomElement(MedicationScheduleStatus::values()),
            'administered_at' => null,
            'administered_by' => null,
            'notes' => fake()->optional()->sentence(),
        ];
    }

    public function pending(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => MedicationScheduleStatus::Pending,
            'administered_at' => null,
            'administered_by' => null,
        ]);
    }
}
