<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DashboardDataSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            ResidentBirthdaySeeder::class,
            ResidentAllergySeeder::class,
            HealthRecordSeeder::class,
            NursingNoteSeeder::class,
            MedicationScheduleSeeder::class,
            MedicationStockAlertSeeder::class,
            NutritionDataSeeder::class,
        ]);
    }
}
