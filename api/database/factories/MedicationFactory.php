<?php

namespace Database\Factories;

use App\Enums\MedicationForm;
use App\Enums\MedicationStatus;
use App\Models\Medication;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\DB;

/**
 * @extends Factory<Medication>
 */
class MedicationFactory extends Factory
{
    protected $model = Medication::class;

    public function definition(): array
    {
        return [
            'facility_id' => DB::table('facilities')->value('id') ?? null,
            'name' => fake()->randomElement([
                'Losartana', 'Dipirona', 'Omeprazol', 'Metformina', 'Amoxicilina',
            ]).' '.fake()->randomElement(['50mg', '500mg', '10mg/ml', '20mg']),
            'active_ingredient' => fake()->word(),
            'form' => fake()->randomElement(MedicationForm::values()),
            'stock_quantity' => fake()->randomFloat(2, 0, 500),
            'stock_unit' => fake()->randomElement([
                'tablet', 'capsule', 'drops', 'ml', 'ampoule', 'sachet', 'tube',
                'bottle', 'puff', 'patch', 'suppository', 'iu', 'ftu', 'box',
            ]),
            'minimum_stock_threshold' => fake()->randomFloat(2, 0, 100),
            'storage_location_id' => null,
            'status' => MedicationStatus::Active->value,
        ];
    }

    public function discontinued(): static
    {
        return $this->state(fn () => ['status' => MedicationStatus::Discontinued->value]);
    }
}
