<?php

namespace App\Jobs;

use App\Models\Medication;
use App\Models\MedicationStockAlert;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class CheckMedicationStockJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(
        public int $medicationId
    ) {}

    public function handle(): void
    {
        $medication = Medication::findOrFail($this->medicationId);

        $hasActiveAlert = MedicationStockAlert::where('medication_id', $medication->id)
            ->where('status', 'active')
            ->exists();

        if ($hasActiveAlert) {
            return;
        }

        if ($medication->stock_quantity <= $medication->minimum_stock_threshold) {
            MedicationStockAlert::create([
                'medication_id' => $medication->id,
                'facility_id' => $medication->facility_id,
                'triggered_at' => now(),
                'status' => 'active',
                'stock_at_trigger' => $medication->stock_quantity,
            ]);
        }
    }
}
