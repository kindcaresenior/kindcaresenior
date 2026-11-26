<?php

namespace Database\Factories;

use App\Enums\IngestionStatus;
use App\Models\Facility;
use App\Models\MealIngestionLog;
use App\Models\NutritionalPrescription;
use App\Models\PrescribedMeal;
use App\Models\Resident;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class MealIngestionLogFactory extends Factory
{
    protected $model = MealIngestionLog::class;

    /**
     * Related records are built lazily (closures), so a field the test
     * overrides never creates its own random facility, resident, prescription
     * or meal as a side effect.
     */
    public function definition(): array
    {
        return [
            'facility_id' => fn () => Facility::factory()->create()->id,
            'resident_id' => fn (array $attributes) => Resident::factory()->create(['facility_id' => $attributes['facility_id']])->id,
            'prescribed_meal_id' => function (array $attributes) {
                $prescription = NutritionalPrescription::factory()->create([
                    'facility_id' => $attributes['facility_id'],
                    'resident_id' => $attributes['resident_id'],
                ]);

                return PrescribedMeal::factory()->create(['nutritional_prescription_id' => $prescription->id])->id;
            },
            'logged_by_user_id' => fn (array $attributes) => User::factory()->withRole('caregiver')->create(['facility_id' => $attributes['facility_id']])->id,
            'ingestion_status' => fake()->randomElement(IngestionStatus::values()),
            'notes' => fake()->optional()->text(120),
            'has_incident' => fake()->boolean(15),
            'incident_type' => fake()->optional(0.2)->randomElement(['coughing', 'choking', 'drowsiness', 'pain']),
            // Always within the current UTC day: a rolling window (e.g. 12 h back) crosses
            // midnight when the suite runs early in the day and breaks "today" totals.
            'recorded_at' => now()->subSeconds(fake()->numberBetween(0, (int) now()->startOfDay()->diffInSeconds(now()))),
        ];
    }
}
