<?php

namespace Database\Factories;

use App\Enums\PrescriptionFrequencyType;
use App\Enums\PrescriptionRoute;
use App\Enums\PrescriptionStatus;
use App\Models\Medication;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\User;
use App\Services\PrescriptionFrequencyCalculator;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\DB;

/**
 * @extends Factory<Prescription>
 */
class PrescriptionFactory extends Factory
{
    protected $model = Prescription::class;

    public function definition(): array
    {
        $intervalHours = fake()->randomElement([4, 6, 8, 12, 24]);
        $firstDoseTime = sprintf('%02d:%02d', fake()->numberBetween(0, 23), fake()->randomElement([0, 30]));

        return [
            'resident_id' => Resident::inRandomOrder()->first()?->id ?? DB::table('residents')->value('id'),
            'medication_id' => Medication::inRandomOrder()->first()?->id ?? DB::table('medications')->value('id'),
            'author_id' => User::inRandomOrder()->first()?->id ?? DB::table('users')->value('id'),
            'prescribing_doctor' => fake()->optional()->name(),
            'dosage' => fake()->randomElement(['50mg', '100mg', '10 UI', '5ml', '1 comprimido']),
            'route' => fake()->randomElement(PrescriptionRoute::values()),
            'frequency_type' => PrescriptionFrequencyType::Fixed->value,
            'interval_hours' => $intervalHours,
            'first_dose_time' => $firstDoseTime,
            'frequency_times' => app(PrescriptionFrequencyCalculator::class)->calculate($intervalHours, $firstDoseTime),
            'start_date' => fake()->dateTimeBetween('-30 days', 'now')->format('Y-m-d'),
            'end_date' => fake()->optional(0.3)->dateTimeBetween('now', '+60 days')?->format('Y-m-d'),
            'instructions' => fake()->optional()->sentence(),
            'status' => fake()->randomElement(PrescriptionStatus::values()),
        ];
    }

    public function fixed(): static
    {
        return $this->state(fn () => [
            'frequency_type' => PrescriptionFrequencyType::Fixed->value,
        ]);
    }

    public function sos(): static
    {
        return $this->state(fn () => [
            'frequency_type' => PrescriptionFrequencyType::Sos->value,
            'interval_hours' => null,
            'first_dose_time' => null,
            'frequency_times' => null,
        ]);
    }
}
