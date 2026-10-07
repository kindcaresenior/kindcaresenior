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

    public function definition(): array
    {
        $facility = Facility::inRandomOrder()->first() ?? Facility::factory()->create();
        $resident = Resident::where('facility_id', $facility->id)->inRandomOrder()->first()
            ?? Resident::factory()->create(['facility_id' => $facility->id]);

        $prescription = NutritionalPrescription::factory()->create([
            'facility_id' => $facility->id,
            'resident_id' => $resident->id,
        ]);

        $meal = PrescribedMeal::factory()->create([
            'nutritional_prescription_id' => $prescription->id,
        ]);

        $loggedBy = User::where('facility_id', $facility->id)
            ->whereHas('roles', function ($q) {
                $q->whereIn('name', ['admin', 'nurse', 'caregiver', 'nutritionist']);
            })->inRandomOrder()->first()
            ?? User::factory()->withRole('caregiver')->create(['facility_id' => $facility->id]);

        return [
            'facility_id' => $facility->id,
            'resident_id' => $resident->id,
            'prescribed_meal_id' => $meal->id,
            'logged_by_user_id' => $loggedBy->id,
            'ingestion_status' => fake()->randomElement(IngestionStatus::values()),
            'notes' => fake()->optional()->text(120),
            'has_incident' => fake()->boolean(15),
            'incident_type' => fake()->optional(0.2)->randomElement(['coughing', 'choking', 'drowsiness', 'pain']),
            'recorded_at' => now()->subMinutes(fake()->numberBetween(0, 720)),
        ];
    }
}
