<?php

namespace Database\Seeders;

use App\Models\Medication;
use App\Models\MedicationStockAlert;
use Illuminate\Database\Seeder;

class MedicationStockAlertSeeder extends Seeder
{
    public function run(): void
    {
        $medications = Medication::where('status', 'active')->get();
        
        foreach ($medications as $medication) {
            if ($medication->stock_quantity <= $medication->minimum_stock_threshold) {
                MedicationStockAlert::create([
                    'medication_id' => $medication->id,
                    'facility_id' => $medication->facility_id,
                    'stock_at_trigger' => (float) $medication->stock_quantity,
                    'status' => 'active',
                    'triggered_at' => now()->subMinutes(rand(1, 120)),
                ]);
            }
        }
    }
}