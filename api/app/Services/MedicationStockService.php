<?php

namespace App\Services;

use App\Enums\MedicationStatus;
use App\Enums\StockMovementType;
use App\Events\RecordModified;
use App\Exceptions\StockUnitChanged;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\StorageLocation;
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

    public function applyAdjustment(Medication $medication, array $data, User $user): void
    {
        $before = DecimalQuantity::toHundredths($medication->stock_quantity);
        $previousUnit = $medication->stock_unit;
        $medication->update($data);

        if ($medication->wasChanged('stock_unit')) {
            $this->recordMovement($medication, StockMovementType::UnitChange, $user, $before, $before, [
                'previous_stock_unit' => $previousUnit,
            ]);
        }
        if ($medication->wasChanged('stock_quantity')) {
            $this->recordMovement(
                $medication,
                StockMovementType::Adjustment,
                $user,
                $before,
                DecimalQuantity::toHundredths($medication->stock_quantity),
            );
        }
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
                ], $user, StockMovementType::InitialEntry);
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
            $medication = $this->applyEntry($routeMedication->id, $data, $user, StockMovementType::Entry);

            DB::afterCommit(fn () => RecordModified::dispatch(Medication::class, $medication->id, null, $user->id, 'update'));

            return $medication->load('storageLocation');
        });
    }

    /**
     * Add a stock entry to a medication: lock, checks, new balance and the
     * entry's lot, expiration and storage location. Must run inside a
     * transaction; callers dispatch the audit event.
     */
    private function applyEntry(int $medicationId, array $data, User $user, StockMovementType $type): Medication
    {
        $medication = $this->lockMedication($medicationId);
        abort_if($medication === null, 404);

        if ($medication->status === MedicationStatus::Discontinued) {
            throw ValidationException::withMessages(['medication' => 'Stock cannot be added to a discontinued medication.']);
        }
        if ($data['expected_stock_unit'] !== $medication->stock_unit) {
            throw new StockUnitChanged;
        }

        $before = DecimalQuantity::toHundredths($medication->stock_quantity);
        $after = $before + DecimalQuantity::toHundredths($data['quantity']);
        if ($after > 9999999999) {
            throw ValidationException::withMessages(['quantity' => 'The resulting stock exceeds the maximum quantity.']);
        }

        // Recheck the effective destination after locking the medication.
        $location = StorageLocation::query()
            ->whereKey($data['storage_location_id'] ?? $medication->storage_location_id)
            ->where('facility_id', $medication->facility_id)
            ->where('is_active', true)
            ->sharedLock()
            ->first();
        if ($location === null) {
            throw ValidationException::withMessages(['storage_location_id' => 'The selected storage location id is invalid.']);
        }

        $medication->update([
            'stock_quantity' => DecimalQuantity::fromHundredths($after),
            'lot_number' => $data['lot_number'],
            'expiration_date' => $data['expiration_date'],
            'storage_location_id' => $location->id,
        ]);
        $this->recordMovement($medication, $type, $user, $before, $after, [
            'lot_number' => $medication->lot_number,
            'expiration_date' => $medication->expiration_date,
            'storage_location_id' => $location->id,
            'storage_location_name' => $location->name,
        ]);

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
     * Record shortfalls even at zero stock. Dispatch the medication audit
     * event only when stock changes and the outermost transaction commits.
     *
     * @return bool Whether the stock changed.
     */
    public function deduct(?Medication $lockedMedication, MedicationSchedule $schedule, User $user): bool
    {
        $requested = DecimalQuantity::toHundredths($schedule->dose_quantity);
        if ($lockedMedication === null || $requested <= 0) {
            return false;
        }

        $before = DecimalQuantity::toHundredths($lockedMedication->stock_quantity);
        $after = max(0, $before - $requested);
        if ($after !== $before) {
            $lockedMedication->update(['stock_quantity' => DecimalQuantity::fromHundredths($after)]);
        }

        $this->recordMovement($lockedMedication, StockMovementType::DoseDeduction, $user, $before, $after, [
            'requested_quantity' => DecimalQuantity::fromHundredths($requested),
            'medication_schedule_id' => $schedule->id,
            'resident_name' => $schedule->resident()->withTrashed()->firstOrFail()->name,
        ]);

        if ($after === $before) {
            return false;
        }

        $medicationId = $lockedMedication->id;
        $userId = $user->id;

        DB::afterCommit(fn () => RecordModified::dispatch(
            Medication::class,
            $medicationId,
            null,
            $userId,
            'update'
        ));

        return true;
    }

    private function recordMovement(Medication $medication, StockMovementType $type, User $user, int $before, int $after, array $details = []): void
    {
        $author = User::withTrashed()->findOrFail($user->id);

        $medication->stockMovements()->create([
            'facility_id' => $medication->facility_id,
            'medication_name' => $medication->name,
            'medication_dosage' => $medication->dosage,
            'type' => $type,
            'quantity_before' => DecimalQuantity::fromHundredths($before),
            'quantity_change' => DecimalQuantity::fromHundredths($after - $before),
            'quantity_after' => DecimalQuantity::fromHundredths($after),
            'stock_unit' => $medication->stock_unit,
            'user_id' => $author->id,
            'user_name' => $author->name,
        ] + $details);
    }
}
