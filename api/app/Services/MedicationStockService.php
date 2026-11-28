<?php

namespace App\Services;

use App\Enums\MedicationStatus;
use App\Events\RecordModified;
use App\Exceptions\StockUnitChanged;
use App\Models\Medication;
use App\Models\User;
use App\Support\DecimalQuantity;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class MedicationStockService
{
    public function validateAdjustment(Medication $medication, array $data): array
    {
        if (array_key_exists('stock_quantity', $data)) {
            if ($data['expected_stock_unit'] !== $medication->stock_unit) {
                throw new StockUnitChanged;
            }

            $current = DecimalQuantity::toHundredths($medication->stock_quantity);
            $new = DecimalQuantity::toHundredths($data['stock_quantity']);
            if (array_key_exists('expected_stock_quantity', $data)
                && DecimalQuantity::toHundredths($data['expected_stock_quantity']) !== $current) {
                abort(409, 'The stock changed since it was loaded. Reload the medication and try again.');
            }
            if ($new !== $current && ! array_key_exists('expected_stock_quantity', $data)) {
                throw ValidationException::withMessages(['expected_stock_quantity' => 'The expected stock quantity field is required.']);
            }
            if ($new === $current) {
                unset($data['stock_quantity']);
            }
        }

        unset($data['expected_stock_unit'], $data['expected_stock_quantity']);

        return $data;
    }

    /**
     * Create a medication and register its initial stock as a stock entry,
     * all in one transaction. The medication is created with a zero balance
     * and the quantity goes through the same rules as POST .../stock-entries.
     * Audit: `create`, then `update` when there is stock, after the commit
     * (one callback, so the order is fixed and a rollback emits neither).
     */
    public function createWithInitialStock(array $data, User $user): Medication
    {
        return DB::transaction(function () use ($data, $user) {
            $quantity = $data['stock_quantity'] ?? 0;
            $entry = array_intersect_key($data, array_flip(['lot_number', 'expiration_date', 'storage_location_id']));
            unset($data['lot_number'], $data['expiration_date'], $data['storage_location_id']);
            $data['stock_quantity'] = 0;

            $medication = Medication::create($data);
            $hasStock = DecimalQuantity::toHundredths($quantity) > 0;

            if ($hasStock) {
                $medication = $this->applyEntry($medication->id, $entry + [
                    'quantity' => $quantity,
                    'expected_stock_unit' => $medication->stock_unit,
                ]);
            }

            DB::afterCommit(function () use ($medication, $user, $hasStock) {
                RecordModified::dispatch(Medication::class, $medication->id, null, $user->id, 'create');
                if ($hasStock) {
                    RecordModified::dispatch(Medication::class, $medication->id, null, $user->id, 'update');
                }
            });

            return $medication->load('storageLocation');
        });
    }

    public function addEntry(Medication $routeMedication, array $data, User $user): Medication
    {
        return DB::transaction(function () use ($routeMedication, $data, $user) {
            $medication = $this->applyEntry($routeMedication->id, $data);

            DB::afterCommit(fn () => RecordModified::dispatch(Medication::class, $medication->id, null, $user->id, 'update'));

            return $medication->load('storageLocation');
        });
    }

    /**
     * Add a stock entry to a medication: lock, checks, new balance and the
     * entry's lot, expiration and storage location. Must run inside a
     * transaction; callers dispatch the audit event.
     */
    public function applyEntry(int $medicationId, array $data): Medication
    {
        $medication = $this->lockMedication($medicationId);
        abort_if($medication === null, 404);

        if ($medication->status === MedicationStatus::Discontinued) {
            throw ValidationException::withMessages(['medication' => 'Stock cannot be added to a discontinued medication.']);
        }
        if ($data['expected_stock_unit'] !== $medication->stock_unit) {
            throw new StockUnitChanged;
        }

        $quantity = DecimalQuantity::toHundredths($medication->stock_quantity)
            + DecimalQuantity::toHundredths($data['quantity']);
        if ($quantity > 9999999999) {
            throw ValidationException::withMessages(['quantity' => 'The resulting stock exceeds the maximum quantity.']);
        }

        $changes = array_intersect_key($data, array_flip(['lot_number', 'expiration_date', 'storage_location_id']));
        $changes['stock_quantity'] = DecimalQuantity::fromHundredths($quantity);
        $medication->update($changes);

        return $medication;
    }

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
