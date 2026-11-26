<?php

namespace App\Services;

use App\Exceptions\MedicationDataChanged;
use App\Exceptions\StaleMedicationLock;
use App\Models\Medication;
use App\Models\Prescription;
use Closure;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Single place that implements the module's lock order:
 *
 *   medications (ascending id)  ->  prescription  ->  schedules (ascending id)
 *
 * Reads done before locking only discover which ids to lock. Everything is
 * reloaded and validated again under lock. If the prescription's medication
 * changed between discovery and lock, the transaction is undone and restarted
 * with the current ids (limited attempts); a medication is never locked out of
 * order. Callers must not nest this inside a transaction that already holds
 * other medication locks.
 */
class MedicationLockCoordinator
{
    private const ATTEMPTS = 3;

    /**
     * Run $callback in one transaction holding locks on the given medications.
     * Soft-deleted or missing medications are simply absent from the collection.
     *
     * @param  array<int, int|null>  $medicationIds
     * @param  Closure(Collection<int, Medication>): mixed  $callback
     */
    public function withMedications(array $medicationIds, Closure $callback): mixed
    {
        return DB::transaction(function () use ($medicationIds, $callback) {
            return $callback($this->lockMedications($medicationIds));
        }, self::ATTEMPTS);
    }

    /**
     * Run $callback in one transaction holding, in order, the locks on the
     * prescription's medication (plus $extraMedicationIds) and on the
     * prescription itself, reloaded under lock.
     *
     * @param  array<int, int|null>  $extraMedicationIds
     * @param  Closure(Prescription, Collection<int, Medication>): mixed  $callback
     *
     * @throws MedicationDataChanged when the ids kept changing
     */
    public function withPrescription(int $prescriptionId, array $extraMedicationIds, Closure $callback): mixed
    {
        for ($attempt = 1; $attempt <= self::ATTEMPTS; $attempt++) {
            $discovered = $this->discoverMedicationId($prescriptionId);

            try {
                return DB::transaction(function () use ($prescriptionId, $discovered, $extraMedicationIds, $callback) {
                    $medications = $this->lockMedications([$discovered, ...$extraMedicationIds]);

                    $prescription = Prescription::withTrashed()
                        ->whereKey($prescriptionId)
                        ->lockForUpdate()
                        ->firstOrFail();

                    // Only a different id is stale; the medication itself may be
                    // soft-deleted and therefore absent from the collection.
                    if ($prescription->medication_id !== $discovered) {
                        throw new StaleMedicationLock;
                    }

                    return $callback($prescription, $medications);
                }, self::ATTEMPTS);
            } catch (StaleMedicationLock) {
                continue;
            }
        }

        throw new MedicationDataChanged;
    }

    /**
     * Read, without locking, the medication id used to decide what to lock.
     * Protected so tests can simulate a change between discovery and lock.
     */
    protected function discoverMedicationId(int $prescriptionId): int
    {
        return (int) Prescription::withTrashed()->whereKey($prescriptionId)->value('medication_id');
    }

    /**
     * @param  array<int, int|null>  $ids
     * @return Collection<int, Medication>
     */
    private function lockMedications(array $ids): Collection
    {
        $ids = collect($ids)->filter()->map(fn ($id) => (int) $id)->unique()->sort()->values();

        if ($ids->isEmpty()) {
            return new Collection;
        }

        return Medication::query()
            ->whereIn('id', $ids)
            ->orderBy('id')
            ->lockForUpdate()
            ->get()
            ->keyBy('id');
    }
}
