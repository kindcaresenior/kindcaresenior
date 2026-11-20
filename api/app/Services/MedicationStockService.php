<?php

namespace App\Services;

use App\Events\RecordModified;
use App\Models\Medication;
use App\Support\DecimalQuantity;
use Illuminate\Support\Facades\DB;

class MedicationStockService
{
    /**
     * Lock a medication row for the rest of the current transaction.
     *
     * Lock order across the module is medication first, then the schedule.
     * Returns null for a missing or soft-deleted medication.
     */
    public function lockMedication(int $medicationId): ?Medication
    {
        return Medication::query()->whereKey($medicationId)->lockForUpdate()->first();
    }

    /**
     * Deduct one dose from an already locked medication.
     *
     * A null or non-positive quantity deducts nothing. The stock never goes
     * below zero and the dose is never blocked for lack of stock. Saving
     * through the model keeps the MedicationObserver (stock alerts) working.
     *
     * The audit event is dispatched only after the outermost transaction
     * commits.
     *
     * @return bool Whether the stock changed.
     */
    public function deduct(?Medication $lockedMedication, string|int|float|null $doseQuantity, int $userId): bool
    {
        if ($lockedMedication === null || DecimalQuantity::toHundredths($doseQuantity) <= 0) {
            return false;
        }

        $newStock = DecimalQuantity::subtractFloorZero($lockedMedication->stock_quantity, $doseQuantity);

        if ($newStock === DecimalQuantity::fromHundredths(DecimalQuantity::toHundredths($lockedMedication->stock_quantity))) {
            return false;
        }

        $lockedMedication->update(['stock_quantity' => $newStock]);

        $medicationId = $lockedMedication->id;

        DB::afterCommit(fn () => RecordModified::dispatch(
            Medication::class,
            $medicationId,
            null,
            $userId,
            'update'
        ));

        return true;
    }
}
