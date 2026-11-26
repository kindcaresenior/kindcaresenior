<?php

namespace Database\Seeders;

use App\Models\Allergy;
use App\Models\Resident;
use Illuminate\Database\Seeder;

class ResidentAllergySeeder extends Seeder
{
    public function run(): void
    {
        $allergies = Allergy::all();
        $activeResidents = Resident::where('status', 'active')->take(20)->get();

        foreach ($activeResidents as $resident) {
            $allergyCount = rand(0, 3);
            $selectedAllergies = $allergies->random(min($allergyCount, $allergies->count()));

            foreach ($selectedAllergies as $allergy) {
                $resident->allergies()->syncWithoutDetaching([$allergy->id]);
            }
        }
    }
}
