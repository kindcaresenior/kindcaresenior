<?php

namespace Database\Seeders;

use App\Enums\ResidentCareStatus;
use App\Enums\ResidentStatus;
use App\Models\Resident;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

class ResidentBirthdaySeeder extends Seeder
{
    public function run(): void
    {
        $facilityId = 1;
        
        $today = Carbon::today();
        
        $specialBirthdays = [
            ['name' => 'Carlos Mendes', 'birth_date' => $today->subYears(70)->toDateString(), 'care_status' => ResidentCareStatus::Stable->value],
            ['name' => 'Ana Silva', 'birth_date' => $today->subYears(65)->toDateString(), 'care_status' => ResidentCareStatus::Stable->value],
            ['name' => 'João Santos', 'birth_date' => $today->copy()->subYears(80)->toDateString(), 'care_status' => ResidentCareStatus::UnderObservation->value],
        ];

        foreach ($specialBirthdays as $data) {
            Resident::create([
                'facility_id' => $facilityId,
                'name' => $data['name'],
                'birth_date' => $data['birth_date'],
                'admission_date' => $today->subDays(rand(1, 30)),
                'status' => ResidentStatus::Active->value,
                'care_status' => $data['care_status'],
                'photo_url' => null,
            ]);
        }
    }
}