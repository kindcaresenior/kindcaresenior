<?php

namespace App\Observers;

use App\Jobs\CheckMedicationStockJob;
use App\Models\Medication;
use App\Models\MedicationStockAlert;

class MedicationObserver
{
    public function updated(Medication $medication): void
    {
        if ($medication->wasChanged('stock_quantity')) {
            if ($medication->stock_quantity <= $medication->minimum_stock_threshold) {
                CheckMedicationStockJob::dispatch($medication->id)->afterCommit();
            } else {
                MedicationStockAlert::where('medication_id', $medication->id)
                    ->where('status', 'active')
                    ->update([
                        'resolved_at' => now(),
                        'status' => 'resolved',
                    ]);
            }
        }
    }
}
