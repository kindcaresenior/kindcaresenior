<?php

namespace Database\Factories;

use App\Models\Facility;
use App\Models\HydrationLog;
use App\Models\Resident;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class HydrationLogFactory extends Factory
{
    protected $model = HydrationLog::class;

    public function definition(): array
    {
        $facility = Facility::inRandomOrder()->first() ?? Facility::factory()->create();
        $resident = Resident::where('facility_id', $facility->id)->inRandomOrder()->first()
            ?? Resident::factory()->create(['facility_id' => $facility->id]);

        $loggedBy = User::where('facility_id', $facility->id)
            ->whereHas('roles', function ($q) {
                $q->whereIn('name', ['admin', 'nurse', 'caregiver', 'nutritionist']);
            })->inRandomOrder()->first()
            ?? User::factory()->withRole('caregiver')->create(['facility_id' => $facility->id]);

        return [
            'facility_id' => $facility->id,
            'resident_id' => $resident->id,
            'logged_by_user_id' => $loggedBy->id,
            'amount_ml' => fake()->numberBetween(50, 500),
            'recorded_at' => now()->subMinutes(fake()->numberBetween(0, 720)),
        ];
    }
}
