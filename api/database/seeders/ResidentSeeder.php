<?php

namespace Database\Seeders;

use App\Enums\ResidentCareStatus;
use App\Enums\ResidentStatus;
use App\Models\Facility;
use App\Models\Resident;
use Illuminate\Database\Seeder;

class ResidentSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $facilityId = Facility::first()?->id ?? 1;

        // Ensure existing resident Izaque is active for testing
        Resident::where('name', 'like', '%Izaque%')->update(['status' => ResidentStatus::Active->value]);

        // Generate 50 residents with diverse statuses (majority active)
        Resident::factory()
            ->count(50)
            ->sequence(fn ($sequence) => [
                'facility_id' => $facilityId,
                'status' => match ($sequence->index % 10) {
                    0, 1, 2, 3, 4, 5, 6 => ResidentStatus::Active->value, // 70% active
                    7 => ResidentStatus::Hospitalized->value,
                    8 => ResidentStatus::Leave->value,
                    default => ResidentStatus::PreAdmission->value,
                },
                'care_status' => match ($sequence->index % 4) {
                    0, 1 => ResidentCareStatus::Stable->value,
                    2 => ResidentCareStatus::UnderObservation->value,
                    default => ResidentCareStatus::SpecialCare->value,
                },
            ])
            ->create();
    }
}
