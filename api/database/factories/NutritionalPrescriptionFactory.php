<?php

namespace Database\Factories;

use App\Enums\AdministrationRoute;
use App\Enums\DietType;
use App\Enums\ThickeningLevel;
use App\Models\Facility;
use App\Models\NutritionalPrescription;
use App\Models\Resident;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\DB;

class NutritionalPrescriptionFactory extends Factory
{
    protected $model = NutritionalPrescription::class;

    public function definition(): array
    {
        $facilityId = Facility::inRandomOrder()->first()?->id
            ?? DB::table('facilities')->value('id');
        $resident = Resident::where('facility_id', $facilityId)->inRandomOrder()->first()
            ?? Resident::factory()->create(['facility_id' => $facilityId]);
        $dietitian = User::where('facility_id', $facilityId)->whereHas('roles', function ($q) {
            $q->whereIn('name', ['admin', 'nutritionist']);
        })->inRandomOrder()->first()
            ?? User::factory()->withRole('nutritionist')->create(['facility_id' => $facilityId]);

        return [
            'facility_id' => $facilityId,
            'resident_id' => $resident->id,
            'dietitian_id' => $dietitian->id,
            'diet_type' => fake()->randomElement(DietType::values()),
            'route' => fake()->randomElement(AdministrationRoute::values()),
            'thickening_level' => fake()->randomElement(ThickeningLevel::values()),
            'caloric_target_kcal' => fake()->numberBetween(1200, 2500),
            'hydration_target_ml' => fake()->numberBetween(1500, 3000),
            'valid_from' => now()->subDays(fake()->numberBetween(0, 10)),
            'valid_until' => fake()->optional(0.7)->dateTimeBetween('now', '+90 days'),
            'is_active' => fake()->boolean(80),
            'notes' => fake()->optional()->sentence(),
        ];
    }
}
